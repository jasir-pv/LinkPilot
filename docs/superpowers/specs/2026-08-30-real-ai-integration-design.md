# Real AI Integration — Design

**Date:** 2026-08-30
**Status:** Approved for planning
**Supersedes:** the simulated-generation section of `2026-07-05-pbos-prototype-design.md`

## Goal

Replace PBOS's simulated post generation with live AI: **Claude** writes the copy,
**Google Gemini (Nano Banana)** generates the visual. The app must keep working
with no API keys configured, and no screen or client-side module may change its
contract.

## Scope

In scope:

- Live text generation (caption, hashtags, poster headline, visual direction).
- Live image generation, written to disk and rendered by the existing `Poster`.
- Brand Brain grounding reaching the generator for the first time.
- Per-layer fallback to the existing simulated provider.

Out of scope:

- Video generation. The `video` format gets a real still as its poster frame; the
  play button and duration badge stay simulated.
- Database, auth, real LinkedIn publishing — unchanged from the prototype.

## Provider decisions

**Text — Claude, `claude-opus-5`.** Called through the official
`@anthropic-ai/sdk` with `client.messages.parse()` and `zodOutputFormat`, so the
response is schema-validated JSON rather than prose requiring parsing.

**Image — Google Gemini `gemini-3.1-flash-image` (Nano Banana 2)** via
`@google/genai`, on the Interactions API (`ai.interactions.create`).

> Imagen was the original candidate. Google shut the Imagen models down on
> **2026-08-17**; Nano Banana is the documented replacement, and the Interactions
> API became Gemini's default interface in June 2026. `gemini-3-pro-image` is the
> higher-quality, higher-cost alternative if output quality proves insufficient.

## Architecture

The existing `AIProvider` interface in `lib/ai/provider.ts` is **unchanged**. All
consumers — `app/api/generate/route.ts`, `app/api/occasions/generate-batch/route.ts`,
`lib/api.ts`, and every screen — are untouched. Beneath that interface, `lib/ai/`
splits along a text/image seam:

| File | Responsibility |
|---|---|
| `provider.ts` | Existing `AIProvider` contract (unchanged) |
| `textProvider.ts` | `interface TextProvider { generateText(req: GenerateRequest): Promise<TextDraft> }` |
| `imageProvider.ts` | `interface ImageProvider { generateImage(spec: ImageSpec): Promise<ImageResult> }` |
| `claudeText.ts` | Live text implementation |
| `geminiImage.ts` | Live image implementation |
| `mockText.ts` | Simulated text — today's `mockProvider` copy logic |
| `mockImage.ts` | Simulated image — returns `imageUrl: null` (gradient poster) |
| `prompt.ts` | System/user prompt construction and the output schema |
| `compose.ts` | Implements `AIProvider`; orchestrates text → image with per-layer fallback |
| `index.ts` | `getProvider()` factory — env-driven live/mock selection per layer |

The existing `mockProvider.ts` is decomposed into `mockText.ts` and `mockImage.ts`;
its deterministic, seeded behaviour is preserved.

**Why this split rather than one live provider:** it lets text and image fail and
be tested independently. A missing image key still yields real Claude copy on a
gradient poster, and prompt logic is unit-testable with no image credentials.

### Data flow

```
Route handler
  └─ getProvider()            → AIProvider (compose.ts)
       ├─ TextProvider        → claudeText | mockText
       │    └─ returns TextDraft { text, hashtags, headline, gradient,
       │                           motif, imagePrompt, videoDurationSec }
       └─ ImageProvider       → geminiImage | mockImage
            └─ writes public/generated/<uuid>.png, returns { imageUrl }
  └─ GeneratedDraft (existing shape + imageUrl + provider)
```

## Type changes

All three are additive; seeded posts and existing screens keep working.

`lib/types.ts`:

- `VisualSpec` gains `imageUrl?: string | null`. When set, `Poster` renders the
  image; when null or absent it draws today's CSS gradient. The `gradient` stops
  remain as both the loading state and the fallback state.
- `GeneratedDraft` gains
  `provider: { text: "claude" | "mock"; image: "gemini" | "mock" | "none" }`.
  `"none"` means the format required no image.
- `GenerateRequest` gains
  `grounding?: { name, headline, company, bio, assetSummaries: string[] }`.

`GenerateRequest` fields `source`, `rawInput`, `rewrite`, `tone`, `format`,
`occasion`, and `topics` are unchanged.

### Grounding

`getBrandBrain()` already holds `bio`, `headline`, `company`, and
`assets[].summary`, and none of it currently reaches the generator — the routes
pass only `tone` and `topics`. Both routes will populate `grounding` from the
Brand Brain. This is what makes generated posts genuinely reflect the user rather
than only their tone sliders.

## Text generation

### Output schema

```ts
const PostDraft = z.object({
  text: z.string(),                                  // caption, newline-separated
  hashtags: z.array(z.string()).max(4),
  headline: z.string(),                              // ≤6 words, poster overlay
  gradient: z.tuple([z.string(), z.string()]),       // two hex stops
  motif: z.enum(["arc", "grid", "waves", "orbit", "beam"]),
  imagePrompt: z.string(),
  videoDurationSec: z.number().nullable(),
});
```

Claude choosing `gradient`, `motif`, and `headline` replaces the seeded hash over
five fixed options in `mockProvider.ts`, so posters vary meaningfully even when
the image layer is disabled.

### Request parameters

- `model: "claude-opus-5"`
- `thinking: { type: "adaptive" }`
- `output_config: { effort: "medium", format: zodOutputFormat(PostDraft) }`

Effort `medium` rather than the default `high`: short-form creative writing at
volume, where effort is the primary cost lever. Revisit if quality is
insufficient.

### Prompt structure and caching

The **system prompt is the stable prefix** and carries
`cache_control: { type: "ephemeral" }`. It contains, in fixed order:

1. Role and LinkedIn formatting rules.
2. Brand Brain grounding (name, headline, company, bio, asset summaries).
3. Expertise topics.
4. Tone rubric translating the 0–100 `formality` / `energy` / `emoji` sliders
   into explicit written direction.

The **user message is the volatile suffix**: the idea or occasion, requested
format, and any rewrite instruction.

This ordering is load-bearing for batch generation: eight occasion posts share one
identical cached prefix, so calls 2–8 read the grounding at roughly 10% of input
cost. The system prompt must be byte-stable across calls within a request — no
timestamps, no non-deterministic ordering.

### Format shaping

Length and structure per format (`text`, `image_text`, `image`, `video`) move into
the prompt as explicit instructions, replacing the hardcoded line assembly in
`mockProvider.ts`. `videoDurationSec` is returned by the model for `video` and
null otherwise.

### Batch generation

`app/api/occasions/generate-batch/route.ts` replaces its sequential `for` loop
with `Promise.all`, so wall-clock time is approximately the slowest single post
rather than the sum. The existing cap of 8 is retained. The route declares
`export const maxDuration = 300`.

## Image generation

```ts
const ai = new GoogleGenAI({});                 // reads GEMINI_API_KEY
const interaction = await ai.interactions.create({
  model: "gemini-3.1-flash-image",
  input: imagePrompt,
  response_format: {
    type: "image",
    mime_type: "image/png",
    aspect_ratio,                                // "1:1" or "16:9"
    image_size: "1K",
  },
});
const buffer = Buffer.from(interaction.output_image.data, "base64");
```

**Prompt construction.** Claude's `imagePrompt` plus a fixed style suffix and an
explicit instruction that the image contain **no text, letters, or words** —
`Poster` already overlays the headline in the DOM, and Nano Banana renders text
well enough to otherwise produce two competing headlines on one card.

**Size.** `1K`, not 2K or 4K. The image displays in a card a few hundred pixels
wide, and image size is the main cost dial.

**Storage.** Bytes are written to `public/generated/<uuid>.png` (directory created
lazily on first write; `/public/generated` added to `.gitignore`), and
`visual.imageUrl` is set to `/generated/<uuid>.png` — a static path Next serves
directly. Images therefore survive server restarts even though the in-memory post
store does not; orphaned files are acceptable for a prototype and are not
garbage-collected.

**Per-format policy:**

| Format | Image call | Aspect ratio | Result |
|---|---|---|---|
| `text` | No | — | `provider.image: "none"` |
| `image_text` | Yes | `1:1` | Image behind DOM headline |
| `image` | Yes | `1:1` | Image behind DOM headline |
| `video` | Yes | `16:9` | Real still as poster frame; play button and duration remain simulated |

## Configuration

`.env.local` (gitignored), with a committed `.env.example`:

```
ANTHROPIC_API_KEY=...
GEMINI_API_KEY=...
PBOS_AI_TEXT=claude|mock      # optional override
PBOS_AI_IMAGE=gemini|mock     # optional override
```

`getProvider()` selects live per layer when that layer's key is present and no
override forces mock. This allows live copy with simulated visuals while tuning
prompts, without spending image credits.

**Key safety.** All `lib/ai/*` modules are server-only, imported exclusively from
route handlers. `lib/api.ts` is `"use client"` and must never import them. Keys
are read from `process.env` inside provider modules, never passed through props or
JSON responses.

## Error handling and fallback

`compose.ts` wraps each layer in its own try/catch:

- Text failure → `mockText` output, `provider.text: "mock"`.
- Image failure → `imageUrl: null` with the CSS gradient poster and real Claude
  copy retained, `provider.image: "mock"`.

Failures are logged server-side with enough context to diagnose, and always
surfaced through the `provider` field — never presented as live output.

**Anthropic errors** are caught in a most-specific-first chain:
`AuthenticationError` → `RateLimitError` → `APIError`. Two non-exception failure
modes need explicit guards, since both return successfully:

- `response.parsed_output === null` (schema parsing failed).
- `response.stop_reason === "refusal"` (HTTP 200, no usable content).

Both fall back to mock rather than throwing.

**Timeouts.** The Anthropic client is constructed with `timeout: 60_000` and
`maxRetries: 2` — the SDK default is 10 minutes, which would freeze the Studio on
a hung call. Gemini calls run under a 90s `AbortSignal.timeout`.

## UI changes

The only UI change is in `app/(app)/studio/page.tsx`:

- A small badge on the generated draft indicating what produced it.
- When a fallback occurred, a quiet inline notice — "live AI unavailable —
  showing simulated draft" — rather than silently presenting mock output as live.

`components/Poster.tsx` renders `visual.imageUrl` as a background image when
present, falling back to the existing gradient when null. No other component
changes.

## Testing

Test-driven, with no live API calls in the suite.

- `mockProvider.test.ts` is refactored onto `mockText`, preserving its existing
  determinism coverage.
- **Composer tests** with stub providers: text throws → mock copy used and
  `provider.text === "mock"`; image throws → `imageUrl` null and gradient intact;
  `text` format → image provider never invoked.
- **Factory tests**: env matrix → correct live/mock selection per layer, including
  the override variables.
- **Prompt-builder tests**: grounding fields and tone-slider mapping appear in the
  system prompt; the system prompt is byte-identical across calls with the same
  Brand Brain (cache-prefix stability — a silent regression here removes the batch
  cost savings without any visible failure).

`npm run test` and `npm run typecheck` must pass.

## Risks

| Risk | Mitigation |
|---|---|
| Image spend on batch (8 images per click) | `1K` size; `text` format skips images; `PBOS_AI_IMAGE=mock` override during development |
| Batch latency exceeding platform limits | `Promise.all` + `maxDuration = 300` |
| Cache-prefix regression silently raising cost | Byte-stability test on the system prompt |
| Nano Banana quality insufficient | `gemini-3-pro-image` is a drop-in model-ID change |
| Orphaned image files accumulating | Accepted for a prototype; gitignored, not garbage-collected |
