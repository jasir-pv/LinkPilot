# Real AI Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace PBOS's simulated post generation with live AI — Claude writes the copy, Google Gemini (Nano Banana) generates the visual — while the app keeps working with no API keys configured.

**Architecture:** The existing `AIProvider` interface stays unchanged, so no route, client helper, or screen changes its contract. Beneath it, `lib/ai/` splits into a `TextProvider` and an `ImageProvider`, composed by `compose.ts` with independent per-layer fallback to the simulated providers. A `getProvider()` factory picks live-or-mock per layer from environment variables.

**Tech Stack:** Next.js 16 (App Router), TypeScript (strict), Vitest (node environment), `@anthropic-ai/sdk`, `@google/genai`, `zod`.

**Spec:** `docs/superpowers/specs/2026-08-30-real-ai-integration-design.md`

## Global Constraints

These apply to every task. Read them before starting any task.

- **`lib/ai/provider.ts` must not change.** The `AIProvider` interface is the seam the whole app depends on.
- **All type changes are additive.** Seeded posts in `lib/store.ts` and every existing screen must keep working with no migration.
- **No live API calls in the test suite.** Providers take injected clients; tests pass fakes. Never use a real key in a test.
- **`lib/ai/*` is server-only.** Import it only from `app/api/**` route handlers. `lib/api.ts` is `"use client"` and must never import from `lib/ai/`.
- **Model IDs, verbatim:** text `claude-opus-5`; image `gemini-3.1-flash-image`.
- **Claude request parameters, verbatim:** `thinking: { type: "adaptive" }`, `output_config: { effort: "medium", format: zodOutputFormat(PostDraftSchema) }`.
- **Client limits, verbatim:** Anthropic `timeout: 60_000`, `maxRetries: 2` (TypeScript SDK timeouts are milliseconds). Gemini calls wrapped in a 90 000 ms timeout.
- **Image size `"1K"`.** Not 2K or 4K — image size is the main cost dial.
- **Vitest only collects `lib/**/*.test.ts`** (see `vitest.config.ts`) in a **node** environment. There is no jsdom and no React Testing Library — do not write component tests, and do not add those dependencies. Component correctness is covered by extracting pure helpers into `lib/` and testing those.
- **Path alias `@/` maps to the repo root**, in both `tsconfig.json` and `vitest.config.ts`.
- **After every task, `npm run test` and `npm run typecheck` must both pass.** Every commit leaves the repo green and the app runnable.

---

## File Structure

**Created:**

| File | Responsibility |
|---|---|
| `lib/visual.ts` | Pure helper turning a `VisualSpec` into a CSS background value |
| `lib/visual.test.ts` | Tests for the above |
| `lib/ai/textProvider.ts` | `TextProvider` interface + `TextDraft` type |
| `lib/ai/imageProvider.ts` | `ImageProvider` interface + `ImageSpec` / `ImageResult` types |
| `lib/ai/mockText.ts` | Simulated copy generation (moved from `mockProvider.ts`) |
| `lib/ai/mockText.test.ts` | Tests moved from `mockProvider.test.ts` |
| `lib/ai/mockImage.ts` | Simulated image provider — always returns `imageUrl: null` |
| `lib/ai/compose.ts` | Composes a `TextProvider` + `ImageProvider` into an `AIProvider`, with per-layer fallback |
| `lib/ai/compose.test.ts` | Fallback and format-policy tests using stub providers |
| `lib/ai/prompt.ts` | Output schema, system-prompt and user-prompt builders |
| `lib/ai/prompt.test.ts` | Grounding, tone mapping, and cache-prefix stability tests |
| `lib/ai/claudeText.ts` | Live Claude text provider |
| `lib/ai/claudeText.test.ts` | Tests with an injected fake client |
| `lib/ai/imageStore.ts` | Writes image bytes to disk, returns a public URL path |
| `lib/ai/imageStore.test.ts` | Tests against a temp directory |
| `lib/ai/geminiImage.ts` | Live Gemini image provider |
| `lib/ai/geminiImage.test.ts` | Tests with an injected fake client |
| `lib/ai/index.ts` | `getProvider()` factory — env-driven per-layer selection |
| `lib/ai/index.test.ts` | Environment matrix tests |
| `.env.example` | Documents the four environment variables |

**Modified:** `lib/types.ts`, `components/Poster.tsx`, `app/api/generate/route.ts`, `app/api/occasions/generate-batch/route.ts`, `app/(app)/studio/page.tsx`, `.gitignore`, `package.json`, `README.md`.

**Deleted:** `lib/ai/mockProvider.ts`, `lib/ai/mockProvider.test.ts` (contents move to `mockText.ts` / `mockText.test.ts` in Task 2, file removed in Task 3).

---

### Task 1: Types and poster image rendering

Adds the three additive type changes and teaches `Poster` to render a real image, falling back to today's gradient when there isn't one. The CSS decision is extracted into a pure function so it can be tested in the node environment.

**Files:**
- Modify: `lib/types.ts`
- Create: `lib/visual.ts`
- Test: `lib/visual.test.ts`
- Modify: `components/Poster.tsx:31-40`
- Modify: `lib/ai/mockProvider.ts:196-204` (keep it compiling against the new required field)

**Interfaces:**
- Consumes: nothing — this is the first task.
- Produces: `VisualSpec.imageUrl?: string | null`; `GeneratedDraft.provider: ProviderTrace`; `GenerateRequest.grounding?: BrandGrounding`; types `BrandGrounding`, `ProviderTrace`; function `posterBackground(visual: VisualSpec): string`.

- [ ] **Step 1: Write the failing test**

Create `lib/visual.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { posterBackground } from "@/lib/visual";
import type { VisualSpec } from "@/lib/types";

const base: VisualSpec = {
  gradient: ["#6d4aff", "#a855f7"],
  headline: "Consistency Compounds",
  motif: "arc",
};

describe("posterBackground", () => {
  it("returns the gradient when there is no image", () => {
    expect(posterBackground(base)).toBe("linear-gradient(135deg, #6d4aff, #a855f7)");
  });

  it("returns the gradient when imageUrl is explicitly null", () => {
    expect(posterBackground({ ...base, imageUrl: null })).toBe(
      "linear-gradient(135deg, #6d4aff, #a855f7)"
    );
  });

  it("layers the image over the gradient when present", () => {
    const css = posterBackground({ ...base, imageUrl: "/generated/abc.png" });
    expect(css).toContain('url("/generated/abc.png")');
    expect(css).toContain("center/cover no-repeat");
    // gradient is retained underneath so a slow-loading image never flashes white
    expect(css).toContain("linear-gradient(135deg, #6d4aff, #a855f7)");
  });

  it("escapes double quotes in the url to prevent breaking out of the css value", () => {
    const css = posterBackground({ ...base, imageUrl: '/generated/a"b.png' });
    expect(css).toContain('a%22b.png');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/visual.test.ts`
Expected: FAIL — cannot resolve `@/lib/visual`.

- [ ] **Step 3: Add the type changes**

In `lib/types.ts`, modify `VisualSpec` to add the optional field:

```ts
/** A generated visual descriptor — rendered client-side as a CSS poster. */
export interface VisualSpec {
  /** Two hex stops for the gradient background. */
  gradient: [string, string];
  headline: string;
  motif: string;
  /**
   * Public path to a generated image (e.g. "/generated/<uuid>.png").
   * Null or absent means render the CSS gradient poster instead.
   */
  imageUrl?: string | null;
}
```

Add these two new types immediately above `GeneratedDraft`:

```ts
/** Grounding facts about the user, passed to the generator for personalization. */
export interface BrandGrounding {
  name: string;
  headline: string;
  company: string;
  bio: string;
  /** Human summaries of the user's knowledge assets. */
  assetSummaries: string[];
}

/** Records which backend actually produced each half of a draft. */
export interface ProviderTrace {
  text: "claude" | "mock";
  /** "none" means the format required no image. */
  image: "gemini" | "mock" | "none";
}
```

Add the required `provider` field to `GeneratedDraft`:

```ts
export interface GeneratedDraft {
  text: string;
  hashtags: string[];
  visual: VisualSpec;
  format: PostFormat;
  /** Set for video format — the simulated clip length in seconds. */
  videoDurationSec: number | null;
  /** Which backend produced each half. Never hide a fallback from the UI. */
  provider: ProviderTrace;
}
```

Add the optional grounding field to `GenerateRequest`, after `topics`:

```ts
  /** Optional expertise topics to weave in for personalization. */
  topics?: string[];
  /** Facts about the user for grounding. Absent means fall back to tone only. */
  grounding?: BrandGrounding;
```

- [ ] **Step 4: Write the visual helper**

Create `lib/visual.ts`:

```ts
import type { VisualSpec } from "@/lib/types";

/**
 * CSS `background` value for a poster. When the visual carries a generated
 * image we layer it over the gradient, so a slow-loading image never flashes
 * white and a broken one degrades to the original poster look.
 */
export function posterBackground(visual: VisualSpec): string {
  const [from, to] = visual.gradient;
  const gradient = `linear-gradient(135deg, ${from}, ${to})`;
  if (!visual.imageUrl) return gradient;
  const safeUrl = visual.imageUrl.replace(/"/g, "%22");
  return `url("${safeUrl}") center/cover no-repeat, ${gradient}`;
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run lib/visual.test.ts`
Expected: PASS — 4 tests.

- [ ] **Step 6: Use the helper in Poster**

In `components/Poster.tsx`, add the import beside the existing ones:

```ts
import { posterBackground } from "@/lib/visual";
```

Replace the destructuring and the `style` prop. Delete this line near the top of the component body:

```ts
  const [from, to] = visual.gradient;
```

and change the wrapper div's style from:

```tsx
      style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
```

to:

```tsx
      style={{ background: posterBackground(visual) }}
```

Then, so the decorative overlay does not fight a photograph, make the motif conditional — replace:

```tsx
      <Motif motif={visual.motif} />
```

with:

```tsx
      {!visual.imageUrl && <Motif motif={visual.motif} />}
```

and give the headline a scrim for legibility over an image by replacing the label/headline wrapper:

```tsx
      <div className="absolute inset-0 flex flex-col justify-end p-4">
```

with:

```tsx
      <div
        className={
          "absolute inset-0 flex flex-col justify-end p-4" +
          (visual.imageUrl ? " bg-gradient-to-t from-black/60 to-transparent" : "")
        }
      >
```

- [ ] **Step 7: Keep the existing mock provider compiling**

`GeneratedDraft.provider` is now required, so `lib/ai/mockProvider.ts` no longer type-checks. In its returned object (the `return { ... }` at the end of `generatePost`), add the field:

```ts
    return {
      text: lines.join("\n"),
      hashtags: hashtagsFor(seed, occasion, topics),
      visual: buildVisual(seed, occasion),
      format,
      videoDurationSec,
      provider: { text: "mock", image: "none" },
    };
```

- [ ] **Step 8: Run the full suite and typecheck**

Run: `npm run test && npm run typecheck`
Expected: all tests PASS, `tsc --noEmit` reports no errors.

- [ ] **Step 9: Commit**

```bash
git add lib/types.ts lib/visual.ts lib/visual.test.ts components/Poster.tsx lib/ai/mockProvider.ts
git commit -m "feat: add imageUrl/provider/grounding types and image-aware Poster"
```

---

### Task 2: Split the mock into text and image providers

Introduces the two narrow interfaces and moves the existing simulated logic behind them. `mockProvider.ts` becomes a thin delegate so the app keeps working; Task 3 deletes it.

**Files:**
- Create: `lib/ai/textProvider.ts`, `lib/ai/imageProvider.ts`, `lib/ai/mockText.ts`, `lib/ai/mockImage.ts`
- Test: `lib/ai/mockText.test.ts` (adapted from `lib/ai/mockProvider.test.ts`)
- Modify: `lib/ai/mockProvider.ts` (becomes a delegate)
- Delete: `lib/ai/mockProvider.test.ts`

**Interfaces:**
- Consumes: `GenerateRequest`, `GeneratedDraft`, `VisualSpec`, `PostFormat` from Task 1.
- Produces:
  - `interface TextProvider { generateText(req: GenerateRequest): Promise<TextDraft> }`
  - `type TextDraft = { text, hashtags, headline, gradient, motif, imagePrompt, videoDurationSec }`
  - `interface ImageProvider { generateImage(spec: ImageSpec): Promise<ImageResult> }`
  - `type ImageSpec = { prompt: string; aspectRatio: "1:1" | "16:9" }`
  - `type ImageResult = { imageUrl: string | null }`
  - `const mockText: TextProvider`, `const mockImage: ImageProvider`

- [ ] **Step 1: Write the failing test**

Create `lib/ai/mockText.test.ts`. This is `mockProvider.test.ts` retargeted at `mockText.generateText`, which returns a flat `TextDraft` (no nested `visual`), plus one new test for `imagePrompt`:

```ts
import { describe, it, expect } from "vitest";
import { mockText } from "@/lib/ai/mockText";
import type { ToneProfile } from "@/lib/types";

const baseTone: ToneProfile = { formality: 50, energy: 50, emoji: 0 };

describe("mockText.generateText", () => {
  it("returns non-empty text, at least one hashtag, and visual direction", async () => {
    const d = await mockText.generateText({
      source: "text",
      rawInput: "How consistency beats motivation when building a brand.",
      tone: baseTone,
    });
    expect(d.text.trim().length).toBeGreaterThan(0);
    expect(d.hashtags.length).toBeGreaterThanOrEqual(1);
    expect(d.gradient).toHaveLength(2);
    expect(d.headline.length).toBeGreaterThan(0);
    expect(d.imagePrompt.length).toBeGreaterThan(0);
  });

  it("adds emoji when the tone is emoji-forward and omits them otherwise", async () => {
    const req = { source: "text" as const, rawInput: "Lessons from scaling a remote engineering team." };
    const plain = await mockText.generateText({ ...req, tone: { ...baseTone, emoji: 0 } });
    const emojiful = await mockText.generateText({ ...req, tone: { ...baseTone, emoji: 90 } });
    const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    expect(emojiRegex.test(plain.text)).toBe(false);
    expect(emojiRegex.test(emojiful.text)).toBe(true);
  });

  it("is deterministic for the same input", async () => {
    const req = { source: "text" as const, rawInput: "Why documentation is a growth lever.", tone: baseTone };
    const a = await mockText.generateText(req);
    const b = await mockText.generateText(req);
    expect(a.text).toBe(b.text);
    expect(a.gradient).toEqual(b.gradient);
  });

  it("produces shorter output when asked to tighten", async () => {
    const input = "A long reflection on building in public over five years.";
    const long = await mockText.generateText({ source: "text", rawInput: input, tone: baseTone });
    const short = await mockText.generateText({
      source: "text",
      rawInput: input,
      rewrite: "make it shorter",
      tone: baseTone,
    });
    expect(short.text.length).toBeLessThan(long.text.length);
  });
});

describe("mockText formats", () => {
  const req = { source: "text" as const, rawInput: "Why writing is thinking.", tone: baseTone };

  it("image-only produces a single short caption line and no body bullets", async () => {
    const d = await mockText.generateText({ ...req, format: "image" });
    expect(d.text.includes("→")).toBe(false);
    expect(d.text.split("\n").filter((l) => l.trim()).length).toBe(1);
    expect(d.videoDurationSec).toBeNull();
  });

  it("text-only still returns visual direction", async () => {
    const d = await mockText.generateText({ ...req, format: "text" });
    expect(d.gradient).toHaveLength(2);
    expect(d.videoDurationSec).toBeNull();
  });

  it("video format sets a positive clip duration", async () => {
    const d = await mockText.generateText({ ...req, format: "video" });
    expect(d.videoDurationSec).toBeGreaterThan(0);
  });
});

describe("mockText occasions", () => {
  it("weaves the occasion into the caption, hashtags, and headline", async () => {
    const d = await mockText.generateText({
      source: "text",
      rawInput: "",
      tone: { formality: 30, energy: 75, emoji: 0 },
      occasion: { name: "Diwali", blurb: "Festival of lights" },
      topics: ["Applied AI"],
      format: "image_text",
    });
    expect(d.text).toContain("Diwali");
    expect(d.headline).toBe("Diwali");
    expect(d.hashtags).toContain("#Diwali");
  });
});

describe("mockImage", () => {
  it("never produces an image url", async () => {
    const { mockImage } = await import("@/lib/ai/mockImage");
    const r = await mockImage.generateImage({ prompt: "anything", aspectRatio: "1:1" });
    expect(r.imageUrl).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/ai/mockText.test.ts`
Expected: FAIL — cannot resolve `@/lib/ai/mockText`.

- [ ] **Step 3: Define the two interfaces**

Create `lib/ai/textProvider.ts`:

```ts
import type { GenerateRequest } from "@/lib/types";

/** Copy plus the visual *direction* for a post — everything but the pixels. */
export interface TextDraft {
  /** The caption, newline-separated. */
  text: string;
  hashtags: string[];
  /** Short overlay headline for the poster (≤6 words). */
  headline: string;
  /** Two hex stops for the fallback gradient. */
  gradient: [string, string];
  /** One of: arc | grid | waves | orbit | beam. */
  motif: string;
  /** Prompt handed to the image provider. */
  imagePrompt: string;
  /** Clip length in seconds for the video format; null otherwise. */
  videoDurationSec: number | null;
}

/** Generates post copy and visual direction. Implemented by mock and Claude. */
export interface TextProvider {
  generateText(req: GenerateRequest): Promise<TextDraft>;
}
```

Create `lib/ai/imageProvider.ts`:

```ts
/** What the image provider needs in order to draw. */
export interface ImageSpec {
  prompt: string;
  /** "1:1" for square posters, "16:9" for video poster frames. */
  aspectRatio: "1:1" | "16:9";
}

export interface ImageResult {
  /** Public path such as "/generated/<uuid>.png", or null when no image exists. */
  imageUrl: string | null;
}

/** Generates a post visual. Implemented by mock and Gemini. */
export interface ImageProvider {
  generateImage(spec: ImageSpec): Promise<ImageResult>;
}
```

- [ ] **Step 4: Move the simulated logic into mockText**

Create `lib/ai/mockText.ts` by copying **all** of `lib/ai/mockProvider.ts` and making four changes:

1. Change the imports at the top to:

```ts
import type { TextProvider, TextDraft } from "@/lib/ai/textProvider";
import type { GenerateRequest, ToneProfile } from "@/lib/types";
```

2. Delete the now-unused `VisualSpec` import and the `buildVisual` function.

3. Add an image-prompt builder beside the other helpers:

```ts
/** A simple scene description derived from the idea — the mock's stand-in. */
function buildImagePrompt(seed: string, occasion?: { name: string } | null): string {
  // `||` not `??` — toTitle can return an empty string, which ?? would keep.
  const subject = occasion?.name || toTitle(seed) || "professional growth";
  return `An abstract editorial illustration representing ${subject.toLowerCase()}, modern and minimal.`;
}
```

4. Replace the exported `mockProvider` object at the bottom with:

```ts
/** Simulated copy generator — deterministic, offline, tone- and format-aware. */
export const mockText: TextProvider = {
  async generateText(req: GenerateRequest): Promise<TextDraft> {
    const format = req.format ?? "image_text";
    const topics = req.topics ?? [];
    const occasion = req.occasion ?? null;
    const base = (req.rewrite ? `${req.rewrite}: ${req.rawInput}` : req.rawInput).trim();
    const seed = base || occasion?.name || "professional brand";

    const hookLine = occasion ? occasionHook(occasion, req.tone, topics) : hook(req.tone, seed);
    const bodyLines = body(seed, req.tone);
    const ctaLine = cta(req.tone);

    let lines: string[];
    let videoDurationSec: number | null = null;

    if (format === "image") {
      lines = [hookLine];
    } else if (format === "video") {
      lines = [hookLine, "", bodyLines[0], "", ctaLine];
      videoDurationSec = 15 + seededInt(seed, 4) * 10;
    } else {
      lines = [hookLine, "", ...bodyLines, "", ctaLine];
      if (req.rewrite && /short|concise|tighten/i.test(req.rewrite)) {
        lines = [hookLine, "", bodyLines[0], "", ctaLine];
      }
    }

    lines = applyEmoji(lines, req.tone, seed);
    const visualSeed = occasion?.name ?? seed;

    return {
      text: lines.join("\n"),
      hashtags: hashtagsFor(seed, occasion, topics),
      headline: occasion?.name ?? (toTitle(seed) || "Your idea, elevated"),
      gradient: pick(GRADIENTS, visualSeed),
      motif: pick(MOTIFS, visualSeed + "motif"),
      imagePrompt: buildImagePrompt(seed, occasion),
      videoDurationSec,
    };
  },
};
```

Create `lib/ai/mockImage.ts`:

```ts
import type { ImageProvider, ImageResult } from "@/lib/ai/imageProvider";

/**
 * Simulated image provider. Produces no image at all — the null url makes
 * `Poster` fall back to its CSS gradient, which is the prototype's original look.
 */
export const mockImage: ImageProvider = {
  async generateImage(): Promise<ImageResult> {
    return { imageUrl: null };
  },
};
```

- [ ] **Step 5: Make the old mock provider a delegate**

Replace the entire contents of `lib/ai/mockProvider.ts` with:

```ts
import type { AIProvider } from "@/lib/ai/provider";
import { mockText } from "@/lib/ai/mockText";
import type { GenerateRequest, GeneratedDraft } from "@/lib/types";

/**
 * Temporary shim so the routes keep working until `compose.ts` replaces it.
 * Deleted in the task that introduces the provider factory.
 */
export const mockProvider: AIProvider = {
  async generatePost(req: GenerateRequest): Promise<GeneratedDraft> {
    const d = await mockText.generateText(req);
    return {
      text: d.text,
      hashtags: d.hashtags,
      visual: { gradient: d.gradient, headline: d.headline, motif: d.motif, imageUrl: null },
      format: req.format ?? "image_text",
      videoDurationSec: d.videoDurationSec,
      provider: { text: "mock", image: "none" },
    };
  },
};
```

Delete the old test file, whose assertions now live in `mockText.test.ts`:

```bash
git rm lib/ai/mockProvider.test.ts
```

- [ ] **Step 6: Run tests and typecheck**

Run: `npm run test && npm run typecheck`
Expected: all PASS. `mockText.test.ts` should report 9 tests.

- [ ] **Step 7: Commit**

```bash
git add lib/ai/textProvider.ts lib/ai/imageProvider.ts lib/ai/mockText.ts lib/ai/mockImage.ts lib/ai/mockText.test.ts lib/ai/mockProvider.ts
git commit -m "refactor: split simulated provider into text and image layers"
```

---

### Task 3: Composer, factory, and route wiring

Builds the orchestration with per-layer fallback, the env-driven factory, and switches both routes onto it — including Brand Brain grounding and parallel batch generation. After this task the app runs entirely through the new seam, still fully simulated.

**Files:**
- Create: `lib/ai/compose.ts`, `lib/ai/index.ts`
- Test: `lib/ai/compose.test.ts`, `lib/ai/index.test.ts`
- Modify: `app/api/generate/route.ts`, `app/api/occasions/generate-batch/route.ts`
- Delete: `lib/ai/mockProvider.ts`

**Interfaces:**
- Consumes: `TextProvider`, `TextDraft`, `ImageProvider`, `ImageSpec`, `ImageResult` (Task 2); `AIProvider` (unchanged); `ProviderTrace`, `BrandGrounding` (Task 1).
- Produces:
  - `composeProvider(text: TextProvider, image: ImageProvider, opts?: { textLive?: boolean; imageLive?: boolean }): AIProvider`
  - `getProvider(): AIProvider`
  - `needsImage(format: PostFormat): boolean`
  - `aspectFor(format: PostFormat): "1:1" | "16:9"`

- [ ] **Step 1: Write the failing composer test**

Create `lib/ai/compose.test.ts`:

```ts
import { describe, it, expect, vi } from "vitest";
import { composeProvider } from "@/lib/ai/compose";
import { mockText } from "@/lib/ai/mockText";
import { mockImage } from "@/lib/ai/mockImage";
import type { TextProvider } from "@/lib/ai/textProvider";
import type { ImageProvider } from "@/lib/ai/imageProvider";
import type { ToneProfile } from "@/lib/types";

const tone: ToneProfile = { formality: 50, energy: 50, emoji: 0 };
const req = { source: "text" as const, rawInput: "Why systems beat goals.", tone };

const liveText: TextProvider = {
  async generateText() {
    return {
      text: "Live copy.",
      hashtags: ["#Live"],
      headline: "Live Headline",
      gradient: ["#000000", "#ffffff"] as [string, string],
      motif: "grid",
      imagePrompt: "a live scene",
      videoDurationSec: null,
    };
  },
};

const liveImage: ImageProvider = {
  async generateImage() {
    return { imageUrl: "/generated/live.png" };
  },
};

const brokenText: TextProvider = {
  async generateText() {
    throw new Error("claude is down");
  },
};

const brokenImage: ImageProvider = {
  async generateImage() {
    throw new Error("gemini is down");
  },
};

describe("composeProvider — happy path", () => {
  it("merges text and image into a GeneratedDraft and reports both providers live", async () => {
    const p = composeProvider(liveText, liveImage, { textLive: true, imageLive: true });
    const d = await p.generatePost({ ...req, format: "image_text" });
    expect(d.text).toBe("Live copy.");
    expect(d.visual.imageUrl).toBe("/generated/live.png");
    expect(d.visual.headline).toBe("Live Headline");
    expect(d.provider).toEqual({ text: "claude", image: "gemini" });
  });
});

describe("composeProvider — per-layer fallback", () => {
  it("falls back to mock copy when the text provider throws, keeping the app usable", async () => {
    const p = composeProvider(brokenText, liveImage, { textLive: true, imageLive: true });
    const d = await p.generatePost({ ...req, format: "image_text" });
    expect(d.text.trim().length).toBeGreaterThan(0);
    expect(d.provider.text).toBe("mock");
  });

  it("keeps live copy and drops to the gradient when only the image provider throws", async () => {
    const p = composeProvider(liveText, brokenImage, { textLive: true, imageLive: true });
    const d = await p.generatePost({ ...req, format: "image_text" });
    expect(d.text).toBe("Live copy.");
    expect(d.visual.imageUrl).toBeNull();
    expect(d.visual.gradient).toEqual(["#000000", "#ffffff"]);
    expect(d.provider).toEqual({ text: "claude", image: "mock" });
  });

  it("never throws even when both layers fail", async () => {
    const p = composeProvider(brokenText, brokenImage, { textLive: true, imageLive: true });
    const d = await p.generatePost({ ...req, format: "image_text" });
    expect(d.provider).toEqual({ text: "mock", image: "mock" });
    expect(d.text.trim().length).toBeGreaterThan(0);
  });
});

describe("composeProvider — image policy by format", () => {
  it("never calls the image provider for the text format", async () => {
    const spy = vi.fn(async () => ({ imageUrl: "/generated/x.png" }));
    const p = composeProvider(liveText, { generateImage: spy }, { textLive: true, imageLive: true });
    const d = await p.generatePost({ ...req, format: "text" });
    expect(spy).not.toHaveBeenCalled();
    expect(d.provider.image).toBe("none");
    expect(d.visual.imageUrl).toBeNull();
  });

  it("requests a 16:9 frame for video and 1:1 otherwise", async () => {
    const spy = vi.fn(async () => ({ imageUrl: "/generated/x.png" }));
    const p = composeProvider(liveText, { generateImage: spy }, { textLive: true, imageLive: true });
    await p.generatePost({ ...req, format: "video" });
    expect(spy.mock.calls[0][0].aspectRatio).toBe("16:9");
    await p.generatePost({ ...req, format: "image" });
    expect(spy.mock.calls[1][0].aspectRatio).toBe("1:1");
  });

  it("reports image 'mock' rather than 'gemini' when the image layer is not live", async () => {
    const p = composeProvider(mockText, mockImage, { textLive: false, imageLive: false });
    const d = await p.generatePost({ ...req, format: "image_text" });
    expect(d.provider).toEqual({ text: "mock", image: "mock" });
  });

  it("defaults the format to image_text when none is given", async () => {
    const p = composeProvider(liveText, liveImage, { textLive: true, imageLive: true });
    const d = await p.generatePost(req);
    expect(d.format).toBe("image_text");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run lib/ai/compose.test.ts`
Expected: FAIL — cannot resolve `@/lib/ai/compose`.

- [ ] **Step 3: Write the composer**

Create `lib/ai/compose.ts`:

```ts
import type { AIProvider } from "@/lib/ai/provider";
import type { TextProvider, TextDraft } from "@/lib/ai/textProvider";
import type { ImageProvider } from "@/lib/ai/imageProvider";
import { mockText } from "@/lib/ai/mockText";
import type { GenerateRequest, GeneratedDraft, PostFormat, ProviderTrace } from "@/lib/types";

/** Text-only posts show no visual, so generating one would be pure waste. */
export function needsImage(format: PostFormat): boolean {
  return format !== "text";
}

/** Video poster frames are 16:9; every other visual is square. */
export function aspectFor(format: PostFormat): "1:1" | "16:9" {
  return format === "video" ? "16:9" : "1:1";
}

/**
 * Composes a text and an image provider into the app-facing `AIProvider`.
 *
 * Each layer falls back independently: a dead image API still yields real copy
 * on a gradient poster, and a dead text API still yields a usable draft. Every
 * degradation is recorded in `provider` so the UI can say so rather than
 * passing simulated output off as live AI.
 */
export function composeProvider(
  text: TextProvider,
  image: ImageProvider,
  opts: { textLive?: boolean; imageLive?: boolean } = {}
): AIProvider {
  return {
    async generatePost(req: GenerateRequest): Promise<GeneratedDraft> {
      const format = req.format ?? "image_text";
      const trace: ProviderTrace = {
        text: opts.textLive ? "claude" : "mock",
        image: "none",
      };

      let draft: TextDraft;
      try {
        draft = await text.generateText(req);
      } catch (err) {
        console.error("[ai] text generation failed, falling back to mock:", err);
        draft = await mockText.generateText(req);
        trace.text = "mock";
      }

      let imageUrl: string | null = null;
      if (needsImage(format)) {
        trace.image = opts.imageLive ? "gemini" : "mock";
        try {
          const result = await image.generateImage({
            prompt: draft.imagePrompt,
            aspectRatio: aspectFor(format),
          });
          imageUrl = result.imageUrl;
        } catch (err) {
          console.error("[ai] image generation failed, falling back to gradient:", err);
          imageUrl = null;
          trace.image = "mock";
        }
      }

      return {
        text: draft.text,
        hashtags: draft.hashtags,
        visual: {
          gradient: draft.gradient,
          headline: draft.headline,
          motif: draft.motif,
          imageUrl,
        },
        format,
        videoDurationSec: draft.videoDurationSec,
        provider: trace,
      };
    },
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run lib/ai/compose.test.ts`
Expected: PASS — 8 tests.

- [ ] **Step 5: Write the failing factory test**

Create `lib/ai/index.test.ts`. Because `getProvider()` reads `process.env` at call time, each test mutates and restores it:

```ts
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { getProvider, selectLayers } from "@/lib/ai";

const KEYS = ["ANTHROPIC_API_KEY", "GEMINI_API_KEY", "PBOS_AI_TEXT", "PBOS_AI_IMAGE"] as const;
let saved: Record<string, string | undefined>;

beforeEach(() => {
  saved = {};
  for (const k of KEYS) {
    saved[k] = process.env[k];
    delete process.env[k];
  }
});

afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

describe("selectLayers", () => {
  it("is fully simulated when no keys are set", () => {
    expect(selectLayers()).toEqual({ textLive: false, imageLive: false });
  });

  it("goes live per layer when that layer's key is present", () => {
    process.env.ANTHROPIC_API_KEY = "sk-ant-test";
    expect(selectLayers()).toEqual({ textLive: true, imageLive: false });
    process.env.GEMINI_API_KEY = "gem-test";
    expect(selectLayers()).toEqual({ textLive: true, imageLive: true });
  });

  it("treats an empty or whitespace key as absent", () => {
    process.env.ANTHROPIC_API_KEY = "   ";
    expect(selectLayers().textLive).toBe(false);
  });

  it("lets PBOS_AI_IMAGE=mock force simulated images while text stays live", () => {
    process.env.ANTHROPIC_API_KEY = "sk-ant-test";
    process.env.GEMINI_API_KEY = "gem-test";
    process.env.PBOS_AI_IMAGE = "mock";
    expect(selectLayers()).toEqual({ textLive: true, imageLive: false });
  });

  it("lets PBOS_AI_TEXT=mock force simulated copy", () => {
    process.env.ANTHROPIC_API_KEY = "sk-ant-test";
    process.env.PBOS_AI_TEXT = "mock";
    expect(selectLayers().textLive).toBe(false);
  });

  it("cannot force a layer live without its key", () => {
    process.env.PBOS_AI_TEXT = "claude";
    process.env.PBOS_AI_IMAGE = "gemini";
    expect(selectLayers()).toEqual({ textLive: false, imageLive: false });
  });
});

describe("getProvider", () => {
  it("returns a working provider with no keys configured", async () => {
    const d = await getProvider().generatePost({
      source: "text",
      rawInput: "Shipping beats planning.",
      tone: { formality: 50, energy: 50, emoji: 0 },
      format: "image_text",
    });
    expect(d.text.trim().length).toBeGreaterThan(0);
    expect(d.provider).toEqual({ text: "mock", image: "mock" });
  });
});
```

- [ ] **Step 6: Run test to verify it fails**

Run: `npx vitest run lib/ai/index.test.ts`
Expected: FAIL — cannot resolve `@/lib/ai`.

- [ ] **Step 7: Write the factory**

Create `lib/ai/index.ts`. The live providers do not exist yet, so this version wires the mocks on both layers; Tasks 5 and 6 swap them in.

```ts
import type { AIProvider } from "@/lib/ai/provider";
import { composeProvider } from "@/lib/ai/compose";
import { mockText } from "@/lib/ai/mockText";
import { mockImage } from "@/lib/ai/mockImage";

function hasKey(name: string): boolean {
  return (process.env[name] ?? "").trim().length > 0;
}

/**
 * Decides, per layer, whether to call a real API. A layer goes live only when
 * its key is present and no override forces the mock — so an override can
 * disable a layer but never conjure one without credentials.
 */
export function selectLayers(): { textLive: boolean; imageLive: boolean } {
  return {
    textLive: hasKey("ANTHROPIC_API_KEY") && process.env.PBOS_AI_TEXT !== "mock",
    imageLive: hasKey("GEMINI_API_KEY") && process.env.PBOS_AI_IMAGE !== "mock",
  };
}

/**
 * The app-facing provider. Server-only — never import this from a client
 * component; it reads API keys from the environment.
 */
export function getProvider(): AIProvider {
  const { textLive, imageLive } = selectLayers();
  return composeProvider(mockText, mockImage, { textLive: false, imageLive: false });
}
```

Note the deliberate `false, false`: until the live providers land, no layer can actually be live, and reporting `"claude"` for mock output would be a lie. The `textLive` / `imageLive` values are computed and tested now, and consumed in Tasks 5 and 6.

- [ ] **Step 8: Run test to verify it passes**

Run: `npx vitest run lib/ai/index.test.ts`
Expected: PASS — 7 tests.

- [ ] **Step 9: Wire the single-generate route**

Replace the contents of `app/api/generate/route.ts` with:

```ts
import { NextResponse } from "next/server";
import { getProvider } from "@/lib/ai";
import { getBrandBrain } from "@/lib/store";
import type { BrandGrounding, GenerateRequest } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: Request) {
  const body = (await req.json()) as Partial<GenerateRequest>;
  const hasIdea = Boolean(body.rawInput && body.rawInput.trim());
  if (!hasIdea && !body.occasion) {
    return NextResponse.json(
      { error: "Provide an idea or an occasion to generate from" },
      { status: 400 }
    );
  }
  const brain = getBrandBrain();
  const grounding: BrandGrounding = {
    name: brain.name,
    headline: brain.headline,
    company: brain.company,
    bio: brain.bio,
    assetSummaries: brain.assets.map((a) => a.summary),
  };
  const draft = await getProvider().generatePost({
    source: body.source ?? "text",
    rawInput: body.rawInput ?? "",
    rewrite: body.rewrite,
    tone: body.tone ?? brain.tone,
    format: body.format,
    occasion: body.occasion ?? null,
    topics: body.topics ?? brain.expertiseTopics,
    grounding,
  });
  return NextResponse.json(draft);
}
```

- [ ] **Step 10: Wire the batch route with parallel generation**

Replace the contents of `app/api/occasions/generate-batch/route.ts` with:

```ts
import { NextResponse } from "next/server";
import { getProvider } from "@/lib/ai";
import { getBrandBrain, createPost, upcomingOccasions } from "@/lib/store";
import type { BrandGrounding, Post, PostFormat } from "@/lib/types";

export const dynamic = "force-dynamic";
/** Up to 8 posts, each a text + image round trip. Generous but bounded. */
export const maxDuration = 300;

interface BatchBody {
  count?: number;
  format?: PostFormat;
}

/**
 * Generate draft posts for the next N upcoming occasions in one shot.
 * Each becomes a `draft` in the queue for the user to review.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as BatchBody;
  const count = Math.min(Math.max(body.count ?? 3, 1), 8);
  const format: PostFormat = body.format ?? "image_text";

  const brain = getBrandBrain();
  const grounding: BrandGrounding = {
    name: brain.name,
    headline: brain.headline,
    company: brain.company,
    bio: brain.bio,
    assetSummaries: brain.assets.map((a) => a.summary),
  };
  const occasions = upcomingOccasions(count);
  const provider = getProvider();

  // Generated in parallel: wall-clock is the slowest post, not the sum.
  const drafts = await Promise.all(
    occasions.map((occ) =>
      provider.generatePost({
        source: "text",
        rawInput: "",
        tone: brain.tone,
        format,
        occasion: { name: occ.name, blurb: occ.blurb },
        topics: brain.expertiseTopics,
        grounding,
      })
    )
  );

  // Written to the store in occasion order, after all generation settles.
  const created: Post[] = drafts.map((draft, i) =>
    createPost({
      source: "text",
      rawInput: occasions[i].name,
      text: draft.text,
      hashtags: draft.hashtags,
      visual: draft.visual,
      format: draft.format,
      videoDurationSec: draft.videoDurationSec,
      occasion: occasions[i].name,
      status: "draft",
    })
  );

  return NextResponse.json({ created, count: created.length }, { status: 201 });
}
```

- [ ] **Step 11: Delete the shim**

```bash
git rm lib/ai/mockProvider.ts
```

- [ ] **Step 12: Run tests and typecheck**

Run: `npm run test && npm run typecheck`
Expected: all PASS, no errors. Confirm nothing still imports the deleted file:

Run: `grep -rn "mockProvider" app lib components`
Expected: no output.

- [ ] **Step 13: Commit**

```bash
git add lib/ai app/api/generate/route.ts app/api/occasions/generate-batch/route.ts
git commit -m "feat: compose providers with per-layer fallback, wire grounding and parallel batch"
```

---

### Task 4: Prompt construction and output schema

Pure, dependency-free prompt building, tested without any SDK. The cache-prefix stability test is the one that protects the batch cost savings.

**Files:**
- Create: `lib/ai/prompt.ts`
- Test: `lib/ai/prompt.test.ts`
- Modify: `package.json` (add `zod`)

**Interfaces:**
- Consumes: `GenerateRequest`, `BrandGrounding`, `ToneProfile` (Task 1).
- Produces:
  - `PostDraftSchema` (a `z.object`) and `type PostDraftOutput = z.infer<typeof PostDraftSchema>`
  - `buildSystemPrompt(req: GenerateRequest): string`
  - `buildUserPrompt(req: GenerateRequest): string`
  - `toneRubric(tone: ToneProfile): string`

- [ ] **Step 1: Install zod**

Run: `npm install zod`

- [ ] **Step 2: Write the failing test**

Create `lib/ai/prompt.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { PostDraftSchema, buildSystemPrompt, buildUserPrompt, toneRubric } from "@/lib/ai/prompt";
import type { BrandGrounding, GenerateRequest, ToneProfile } from "@/lib/types";

const tone: ToneProfile = { formality: 50, energy: 50, emoji: 0 };

const grounding: BrandGrounding = {
  name: "Aneesh Kumar",
  headline: "Head of Applied AI",
  company: "Curanova",
  bio: "Fifteen years turning research into shipped product.",
  assetSummaries: ["Resume: led three ML platform launches", "Talk: scaling eval pipelines"],
};

const base: GenerateRequest = {
  source: "text",
  rawInput: "Why evaluation harnesses matter more than model choice.",
  tone,
  topics: ["Applied AI", "Engineering leadership"],
  grounding,
};

describe("toneRubric", () => {
  it("describes formal, calm, emoji-free voice at the low/high extremes", () => {
    const r = toneRubric({ formality: 90, energy: 10, emoji: 0 });
    expect(r).toMatch(/formal/i);
    expect(r).toMatch(/measured|calm/i);
    expect(r).toMatch(/no emoji/i);
  });

  it("describes casual, high-energy, emoji-forward voice at the opposite extremes", () => {
    const r = toneRubric({ formality: 10, energy: 90, emoji: 90 });
    expect(r).toMatch(/casual|conversational/i);
    expect(r).toMatch(/energetic|high-energy/i);
    expect(r).toMatch(/emoji/i);
    expect(r).not.toMatch(/no emoji/i);
  });
});

describe("buildSystemPrompt", () => {
  it("includes every grounding field so posts reflect the actual person", () => {
    const s = buildSystemPrompt(base);
    expect(s).toContain("Aneesh Kumar");
    expect(s).toContain("Head of Applied AI");
    expect(s).toContain("Curanova");
    expect(s).toContain("Fifteen years turning research into shipped product.");
    expect(s).toContain("led three ML platform launches");
    expect(s).toContain("Applied AI");
  });

  it("works without grounding", () => {
    const s = buildSystemPrompt({ source: "text", rawInput: "x", tone });
    expect(s.length).toBeGreaterThan(0);
    expect(s).not.toContain("undefined");
  });

  it("is byte-identical across calls with the same brand brain, regardless of the idea", () => {
    // The system prompt is the cached prefix. If the volatile idea leaks into
    // it, every batch call misses the cache and costs full price — silently.
    const a = buildSystemPrompt({ ...base, rawInput: "One idea" });
    const b = buildSystemPrompt({ ...base, rawInput: "A completely different idea" });
    expect(a).toBe(b);
  });

  it("is byte-identical across calls that differ only by occasion or format", () => {
    const a = buildSystemPrompt({ ...base, format: "video", occasion: { name: "Diwali", blurb: "x" } });
    const b = buildSystemPrompt({ ...base, format: "text", occasion: null });
    expect(a).toBe(b);
  });

  it("contains no timestamp or random value", () => {
    expect(buildSystemPrompt(base)).not.toMatch(/\d{4}-\d{2}-\d{2}T/);
  });
});

describe("buildUserPrompt", () => {
  it("carries the idea, format, occasion, and rewrite instruction", () => {
    const u = buildUserPrompt({
      ...base,
      format: "video",
      occasion: { name: "Diwali", blurb: "Festival of lights" },
      rewrite: "make it shorter",
    });
    expect(u).toContain("Why evaluation harnesses matter more than model choice.");
    expect(u).toContain("Diwali");
    expect(u).toContain("Festival of lights");
    expect(u).toContain("make it shorter");
    expect(u).toMatch(/video/i);
  });

  it("asks for a single short caption line for the image-only format", () => {
    expect(buildUserPrompt({ ...base, format: "image" })).toMatch(/one line|single line/i);
  });

  it("defaults to the image_text format when none is given", () => {
    expect(buildUserPrompt(base)).toMatch(/caption/i);
  });
});

describe("PostDraftSchema", () => {
  it("accepts a well-formed draft", () => {
    const parsed = PostDraftSchema.safeParse({
      text: "A line.\n\nAnother line.",
      hashtags: ["#AI", "#Leadership"],
      headline: "Evals Beat Models",
      gradient: ["#6d4aff", "#a855f7"],
      motif: "arc",
      imagePrompt: "An abstract illustration of measurement.",
      videoDurationSec: null,
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects an unknown motif", () => {
    const parsed = PostDraftSchema.safeParse({
      text: "x",
      hashtags: [],
      headline: "y",
      gradient: ["#000000", "#ffffff"],
      motif: "sparkles",
      imagePrompt: "z",
      videoDurationSec: null,
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects more than four hashtags", () => {
    const parsed = PostDraftSchema.safeParse({
      text: "x",
      hashtags: ["#a", "#b", "#c", "#d", "#e"],
      headline: "y",
      gradient: ["#000000", "#ffffff"],
      motif: "arc",
      imagePrompt: "z",
      videoDurationSec: null,
    });
    expect(parsed.success).toBe(false);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run lib/ai/prompt.test.ts`
Expected: FAIL — cannot resolve `@/lib/ai/prompt`.

- [ ] **Step 4: Write the prompt module**

Create `lib/ai/prompt.ts`:

```ts
import { z } from "zod";
import type { GenerateRequest, PostFormat, ToneProfile } from "@/lib/types";

/** The exact shape Claude must return. Kept in sync with `TextDraft`. */
export const PostDraftSchema = z.object({
  text: z.string(),
  hashtags: z.array(z.string()).max(4),
  headline: z.string(),
  gradient: z.tuple([z.string(), z.string()]),
  motif: z.enum(["arc", "grid", "waves", "orbit", "beam"]),
  imagePrompt: z.string(),
  videoDurationSec: z.number().nullable(),
});

export type PostDraftOutput = z.infer<typeof PostDraftSchema>;

/** Turns the three 0-100 sliders into explicit written direction. */
export function toneRubric(tone: ToneProfile): string {
  const formality =
    tone.formality >= 66
      ? "Formal and precise; full sentences, no slang."
      : tone.formality >= 33
        ? "Professional but relaxed; plain language."
        : "Casual and conversational; write the way you speak.";

  const energy =
    tone.energy >= 66
      ? "High-energy and enthusiastic; short punchy lines."
      : tone.energy >= 33
        ? "Steady and confident."
        : "Calm and measured; let the substance carry it.";

  const emoji =
    tone.emoji >= 66
      ? "Emoji-forward: two or three, placed for emphasis."
      : tone.emoji >= 33
        ? "At most one emoji, only if it genuinely helps."
        : "Use no emoji at all.";

  return [formality, energy, emoji].join(" ");
}

/** Length and structure direction per output format. */
function formatDirection(format: PostFormat): string {
  switch (format) {
    case "text":
      return "A text-only LinkedIn post: 120-200 words, no visual. Set videoDurationSec to null.";
    case "image":
      return "An image-only post: the caption must be one line under 20 words. Set videoDurationSec to null.";
    case "video":
      return "A short video post: a tight caption under 60 words. Set videoDurationSec to a whole number between 15 and 45.";
    default:
      return "A post with an image: caption 100-180 words. Set videoDurationSec to null.";
  }
}

/**
 * The cached prefix. Everything here must depend ONLY on the brand brain —
 * never on the idea, format, occasion, or rewrite instruction, and never on
 * the clock. A byte change here invalidates the cache for every batch call.
 */
export function buildSystemPrompt(req: GenerateRequest): string {
  const g = req.grounding;
  const parts: string[] = [
    "You are a ghostwriter producing first-person LinkedIn posts for one specific professional.",
    "Write as them, never about them. No preamble, no meta-commentary, no quotation marks around the post.",
    "Ban generic LinkedIn filler: no \"game-changer\", no \"I'm humbled\", no \"thoughts?\" sign-off, no engagement bait.",
    "Ground every claim in the person's own experience below. If you lack a specific fact, stay general rather than inventing one.",
  ];

  if (g) {
    parts.push(
      "",
      "## Who you are writing as",
      `Name: ${g.name}`,
      `Headline: ${g.headline}`,
      `Company: ${g.company}`,
      `About: ${g.bio}`
    );
    if (g.assetSummaries.length > 0) {
      parts.push("", "## What they have done", ...g.assetSummaries.map((s) => `- ${s}`));
    }
  }

  const topics = req.topics ?? [];
  if (topics.length > 0) {
    parts.push("", "## Their expertise topics", topics.map((t) => `- ${t}`).join("\n"));
  }

  parts.push(
    "",
    "## Voice",
    toneRubric(req.tone),
    "",
    "## Output rules",
    "- `text`: the post body, newline-separated. No hashtags inside it.",
    "- `hashtags`: at most four, each starting with #, PascalCase, specific not generic.",
    "- `headline`: six words or fewer, for a poster overlay.",
    "- `gradient`: two hex colours that suit the subject and contrast with white text.",
    "- `motif`: one of arc, grid, waves, orbit, beam.",
    "- `imagePrompt`: describe a photographic or illustrated scene for the post visual. Describe only imagery — the headline is overlaid separately, so the scene must contain no text, letters, words, logos, or numbers."
  );

  return parts.join("\n");
}

/** The volatile suffix — everything that changes per request. */
export function buildUserPrompt(req: GenerateRequest): string {
  const format = req.format ?? "image_text";
  const parts: string[] = [formatDirection(format)];

  if (req.occasion) {
    parts.push(
      "",
      `Theme the post around this occasion: ${req.occasion.name} — ${req.occasion.blurb}.`,
      "Connect it genuinely to their expertise. Do not write a generic greeting card."
    );
  }

  const idea = req.rawInput.trim();
  if (idea) parts.push("", `Their idea, in their own words:`, idea);
  else if (!req.occasion) parts.push("", "Write about one of their expertise topics.");

  if (req.rewrite) {
    parts.push("", `Revise according to this instruction: ${req.rewrite}`);
  }

  return parts.join("\n");
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run lib/ai/prompt.test.ts`
Expected: PASS — 12 tests.

- [ ] **Step 6: Run tests and typecheck**

Run: `npm run test && npm run typecheck`
Expected: all PASS.

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json lib/ai/prompt.ts lib/ai/prompt.test.ts
git commit -m "feat: add grounded prompt builders and validated output schema"
```

---

### Task 5: Live Claude text provider

Wires Claude behind `TextProvider`. The client is injected so tests use a fake and never touch the network.

**Files:**
- Create: `lib/ai/claudeText.ts`
- Test: `lib/ai/claudeText.test.ts`
- Modify: `lib/ai/index.ts`, `package.json`

**Interfaces:**
- Consumes: `TextProvider`, `TextDraft` (Task 2); `PostDraftSchema`, `buildSystemPrompt`, `buildUserPrompt` (Task 4); `selectLayers` (Task 3).
- Produces:
  - `type ParseFn = (params: Record<string, unknown>) => Promise<ClaudeParseResponse>`
  - `createClaudeTextProvider(parse: ParseFn): TextProvider`
  - `claudeTextProvider(): TextProvider` — builds a real client from `ANTHROPIC_API_KEY`

- [ ] **Step 1: Install the SDK**

Run: `npm install @anthropic-ai/sdk`

- [ ] **Step 2: Write the failing test**

Create `lib/ai/claudeText.test.ts`:

```ts
import { describe, it, expect, vi } from "vitest";
import { createClaudeTextProvider } from "@/lib/ai/claudeText";
import type { GenerateRequest, ToneProfile } from "@/lib/types";

const tone: ToneProfile = { formality: 50, energy: 50, emoji: 0 };

const req: GenerateRequest = {
  source: "text",
  rawInput: "Why evaluation harnesses matter more than model choice.",
  tone,
  topics: ["Applied AI"],
  grounding: {
    name: "Aneesh Kumar",
    headline: "Head of Applied AI",
    company: "Curanova",
    bio: "Fifteen years turning research into shipped product.",
    assetSummaries: ["Resume: led three ML platform launches"],
  },
};

const goodOutput = {
  text: "Evals beat models.\n\nHere is why.",
  hashtags: ["#AppliedAI"],
  headline: "Evals Beat Models",
  gradient: ["#6d4aff", "#a855f7"],
  motif: "arc",
  imagePrompt: "An abstract illustration of measurement instruments.",
  videoDurationSec: null,
};

const ok = { stop_reason: "end_turn", parsed_output: goodOutput };

describe("createClaudeTextProvider — request shape", () => {
  it("sends the pinned model, adaptive thinking, medium effort, and a schema format", async () => {
    const parse = vi.fn(async () => ok);
    await createClaudeTextProvider(parse).generateText(req);

    const params = parse.mock.calls[0][0] as Record<string, any>;
    expect(params.model).toBe("claude-opus-5");
    expect(params.thinking).toEqual({ type: "adaptive" });
    expect(params.output_config.effort).toBe("medium");
    expect(params.output_config.format).toBeDefined();
  });

  it("puts the stable grounding in a cached system block and the volatile idea in the user message", async () => {
    const parse = vi.fn(async () => ok);
    await createClaudeTextProvider(parse).generateText(req);

    const params = parse.mock.calls[0][0] as Record<string, any>;
    // System must be a block array so the cache breakpoint can be attached.
    expect(Array.isArray(params.system)).toBe(true);
    expect(params.system[0].cache_control).toEqual({ type: "ephemeral" });
    expect(params.system[0].text).toContain("Aneesh Kumar");
    // The idea must NOT be in the cached prefix.
    expect(params.system[0].text).not.toContain("evaluation harnesses");
    expect(params.messages[0].role).toBe("user");
    expect(params.messages[0].content).toContain("evaluation harnesses");
  });
});

describe("createClaudeTextProvider — response mapping", () => {
  it("maps parsed output onto a TextDraft", async () => {
    const d = await createClaudeTextProvider(async () => ok).generateText(req);
    expect(d.text).toBe(goodOutput.text);
    expect(d.hashtags).toEqual(["#AppliedAI"]);
    expect(d.headline).toBe("Evals Beat Models");
    expect(d.gradient).toEqual(["#6d4aff", "#a855f7"]);
    expect(d.motif).toBe("arc");
    expect(d.imagePrompt).toBe(goodOutput.imagePrompt);
    expect(d.videoDurationSec).toBeNull();
  });
});

describe("createClaudeTextProvider — failure modes", () => {
  it("throws when parsed_output is null so the composer can fall back", async () => {
    const parse = async () => ({ stop_reason: "end_turn", parsed_output: null });
    await expect(createClaudeTextProvider(parse).generateText(req)).rejects.toThrow(/schema/i);
  });

  it("throws on a refusal, which returns successfully with no usable content", async () => {
    const parse = async () => ({
      stop_reason: "refusal",
      parsed_output: null,
      stop_details: { type: "refusal", category: "cyber", explanation: "no" },
    });
    await expect(createClaudeTextProvider(parse).generateText(req)).rejects.toThrow(/refus/i);
  });

  it("propagates transport errors rather than swallowing them", async () => {
    const parse = async () => {
      throw new Error("connection reset");
    };
    await expect(createClaudeTextProvider(parse).generateText(req)).rejects.toThrow("connection reset");
  });
});

describe("classifyAnthropicError", () => {
  // Real SDK errors are matched by instanceof first; these cover the status
  // fallback, which every SDK error also satisfies via its `status` field.
  it("names auth, rate-limit, and other API failures distinctly", () => {
    expect(classifyAnthropicError({ status: 401 })).toBe("auth");
    expect(classifyAnthropicError({ status: 403 })).toBe("auth");
    expect(classifyAnthropicError({ status: 429 })).toBe("rate_limit");
    expect(classifyAnthropicError({ status: 500 })).toBe("api_500");
    expect(classifyAnthropicError({ status: 400 })).toBe("api_400");
  });

  it("distinguishes a non-API failure", () => {
    expect(classifyAnthropicError(new Error("connection reset"))).toBe("unknown");
    expect(classifyAnthropicError(undefined)).toBe("unknown");
  });
});
```

Add `classifyAnthropicError` to the import at the top of this test file:

```ts
import { createClaudeTextProvider, classifyAnthropicError } from "@/lib/ai/claudeText";
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run lib/ai/claudeText.test.ts`
Expected: FAIL — cannot resolve `@/lib/ai/claudeText`.

- [ ] **Step 4: Write the provider**

Create `lib/ai/claudeText.ts`:

```ts
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { TextProvider, TextDraft } from "@/lib/ai/textProvider";
import { PostDraftSchema, buildSystemPrompt, buildUserPrompt } from "@/lib/ai/prompt";
import type { PostDraftOutput } from "@/lib/ai/prompt";
import type { GenerateRequest } from "@/lib/types";

/** The subset of the SDK response this provider reads. */
export interface ClaudeParseResponse {
  stop_reason?: string | null;
  parsed_output?: PostDraftOutput | null;
  stop_details?: { type: string; category?: string | null; explanation?: string } | null;
}

/** Injectable seam: the real implementation is `client.messages.parse`. */
export type ParseFn = (params: Record<string, unknown>) => Promise<ClaudeParseResponse>;

const MODEL = "claude-opus-5";

/**
 * Classifies a failure for logging, most-specific first. Retryable causes
 * (rate limit, 5xx) are worth distinguishing from permanent ones (bad key,
 * malformed request) when reading server logs. The composer falls back either
 * way — this only decides what the log line says.
 */
export function classifyAnthropicError(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) return "auth";
  if (err instanceof Anthropic.RateLimitError) return "rate_limit";
  if (err instanceof Anthropic.APIError) return `api_${err.status ?? "unknown"}`;
  // Every SDK error also carries `status`; this covers it without instanceof.
  const status = (err as { status?: unknown } | null | undefined)?.status;
  if (typeof status === "number") {
    if (status === 401 || status === 403) return "auth";
    if (status === 429) return "rate_limit";
    return `api_${status}`;
  }
  return "unknown";
}

/** Calls the API, logging a classified reason before rethrowing. */
async function callParse(
  parse: ParseFn,
  params: Record<string, unknown>
): Promise<ClaudeParseResponse> {
  try {
    return await parse(params);
  } catch (err) {
    console.error(`[ai] Claude request failed (${classifyAnthropicError(err)}):`, err);
    throw err;
  }
}

/**
 * Builds a text provider over any `messages.parse`-shaped function. Tests pass
 * a fake; production passes the real SDK method.
 */
export function createClaudeTextProvider(parse: ParseFn): TextProvider {
  return {
    async generateText(req: GenerateRequest): Promise<TextDraft> {
      const response = await callParse(parse, {
        model: MODEL,
        max_tokens: 16000,
        thinking: { type: "adaptive" },
        // The system prompt is the stable cached prefix; the user message holds
        // everything volatile. See prompt.ts for why that split matters.
        system: [
          {
            type: "text",
            text: buildSystemPrompt(req),
            cache_control: { type: "ephemeral" },
          },
        ],
        messages: [{ role: "user", content: buildUserPrompt(req) }],
        output_config: {
          effort: "medium",
          format: zodOutputFormat(PostDraftSchema),
        },
      });

      // A refusal returns HTTP 200 with no usable content.
      if (response.stop_reason === "refusal") {
        const category = response.stop_details?.category ?? "unspecified";
        throw new Error(`Claude refused the request (category: ${category})`);
      }

      // Null parsed_output means the response did not satisfy the schema.
      const out = response.parsed_output;
      if (!out) {
        throw new Error("Claude returned no schema-valid output");
      }

      return {
        text: out.text,
        hashtags: out.hashtags,
        headline: out.headline,
        gradient: out.gradient,
        motif: out.motif,
        imagePrompt: out.imagePrompt,
        videoDurationSec: out.videoDurationSec,
      };
    },
  };
}

/**
 * Production provider. Reads ANTHROPIC_API_KEY from the environment.
 * Server-only — never import from a client component.
 */
export function claudeTextProvider(): TextProvider {
  const client = new Anthropic({
    // The SDK default is 10 minutes, which would hang the Studio on a stuck call.
    timeout: 60_000,
    maxRetries: 2,
  });
  return createClaudeTextProvider((params) =>
    client.messages.parse(params as never) as Promise<ClaudeParseResponse>
  );
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run lib/ai/claudeText.test.ts`
Expected: PASS — 8 tests.

If `zodOutputFormat` is not found at `@anthropic-ai/sdk/helpers/zod`, confirm the export path before changing it:

Run: `ls node_modules/@anthropic-ai/sdk/helpers/`

- [ ] **Step 6: Wire the live text layer into the factory**

In `lib/ai/index.ts`, add the import:

```ts
import { claudeTextProvider } from "@/lib/ai/claudeText";
```

and replace the body of `getProvider()` with:

```ts
export function getProvider(): AIProvider {
  const { textLive, imageLive } = selectLayers();
  const text = textLive ? claudeTextProvider() : mockText;
  return composeProvider(text, mockImage, { textLive, imageLive: false });
}
```

- [ ] **Step 7: Run tests and typecheck**

Run: `npm run test && npm run typecheck`
Expected: all PASS. `index.test.ts` still passes because it clears `ANTHROPIC_API_KEY`, so no client is constructed.

- [ ] **Step 8: Commit**

```bash
git add package.json package-lock.json lib/ai/claudeText.ts lib/ai/claudeText.test.ts lib/ai/index.ts
git commit -m "feat: add live Claude text provider with cached grounding prefix"
```

---

### Task 6: Live Gemini image provider and disk storage

Adds image generation and the file store. Storage is split from the API call so it can be tested against a temp directory.

**Files:**
- Create: `lib/ai/imageStore.ts`, `lib/ai/geminiImage.ts`
- Test: `lib/ai/imageStore.test.ts`, `lib/ai/geminiImage.test.ts`
- Modify: `lib/ai/index.ts`, `.gitignore`, `package.json`

**Interfaces:**
- Consumes: `ImageProvider`, `ImageSpec`, `ImageResult` (Task 2); `selectLayers` (Task 3).
- Produces:
  - `saveGeneratedImage(bytes: Buffer, opts?: { dir?: string }): Promise<string>` — returns `/generated/<uuid>.png`
  - `type CreateInteractionFn = (params: Record<string, unknown>) => Promise<GeminiInteraction>`
  - `createGeminiImageProvider(create: CreateInteractionFn, save?: SaveFn): ImageProvider`
  - `geminiImageProvider(): ImageProvider`

- [ ] **Step 1: Install the SDK**

Run: `npm install @google/genai`

- [ ] **Step 2: Write the failing storage test**

Create `lib/ai/imageStore.test.ts`:

```ts
import { describe, it, expect, afterEach } from "vitest";
import { saveGeneratedImage } from "@/lib/ai/imageStore";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const dirs: string[] = [];

async function tmpDir(): Promise<string> {
  const d = await fs.mkdtemp(path.join(os.tmpdir(), "pbos-img-"));
  dirs.push(d);
  return d;
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((d) => fs.rm(d, { recursive: true, force: true })));
});

describe("saveGeneratedImage", () => {
  it("writes the bytes and returns a public path", async () => {
    const dir = await tmpDir();
    const bytes = Buffer.from("fake-png-bytes");
    const url = await saveGeneratedImage(bytes, { dir });

    expect(url).toMatch(/^\/generated\/[0-9a-f-]{36}\.png$/);
    const written = await fs.readFile(path.join(dir, path.basename(url)));
    expect(written.equals(bytes)).toBe(true);
  });

  it("creates the directory when it does not exist yet", async () => {
    const parent = await tmpDir();
    const dir = path.join(parent, "nested", "generated");
    const url = await saveGeneratedImage(Buffer.from("x"), { dir });
    await expect(fs.stat(path.join(dir, path.basename(url)))).resolves.toBeDefined();
  });

  it("gives every image a distinct name", async () => {
    const dir = await tmpDir();
    const a = await saveGeneratedImage(Buffer.from("a"), { dir });
    const b = await saveGeneratedImage(Buffer.from("b"), { dir });
    expect(a).not.toBe(b);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run lib/ai/imageStore.test.ts`
Expected: FAIL — cannot resolve `@/lib/ai/imageStore`.

- [ ] **Step 4: Write the image store**

Create `lib/ai/imageStore.ts`:

```ts
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

/** Where generated images live, relative to the repo root. */
export const PUBLIC_SUBDIR = "generated";

function defaultDir(): string {
  return path.join(process.cwd(), "public", PUBLIC_SUBDIR);
}

/**
 * Writes image bytes under `public/generated/` and returns the public path
 * Next serves them from. Images therefore outlive the in-memory post store;
 * orphaned files are acceptable for a prototype and are not collected.
 */
export async function saveGeneratedImage(
  bytes: Buffer,
  opts: { dir?: string } = {}
): Promise<string> {
  const dir = opts.dir ?? defaultDir();
  await fs.mkdir(dir, { recursive: true });
  const filename = `${randomUUID()}.png`;
  await fs.writeFile(path.join(dir, filename), bytes);
  return `/${PUBLIC_SUBDIR}/${filename}`;
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run lib/ai/imageStore.test.ts`
Expected: PASS — 3 tests.

- [ ] **Step 6: Write the failing image provider test**

Create `lib/ai/geminiImage.test.ts`:

```ts
import { describe, it, expect, vi } from "vitest";
import { createGeminiImageProvider } from "@/lib/ai/geminiImage";

const pngBase64 = Buffer.from("fake-png").toString("base64");
const okInteraction = { output_image: { data: pngBase64 } };

const save = async () => "/generated/test.png";

describe("createGeminiImageProvider — request shape", () => {
  it("sends the pinned model, png output, 1K size, and the requested aspect ratio", async () => {
    const create = vi.fn(async () => okInteraction);
    await createGeminiImageProvider(create, save).generateImage({
      prompt: "an abstract scene",
      aspectRatio: "16:9",
    });

    const params = create.mock.calls[0][0] as Record<string, any>;
    expect(params.model).toBe("gemini-3.1-flash-image");
    expect(params.response_format.mime_type).toBe("image/png");
    expect(params.response_format.image_size).toBe("1K");
    expect(params.response_format.aspect_ratio).toBe("16:9");
  });

  it("appends the no-text instruction, since the headline is overlaid in the DOM", async () => {
    const create = vi.fn(async () => okInteraction);
    await createGeminiImageProvider(create, save).generateImage({
      prompt: "an abstract scene",
      aspectRatio: "1:1",
    });
    const input = (create.mock.calls[0][0] as Record<string, any>).input as string;
    expect(input).toContain("an abstract scene");
    expect(input).toMatch(/no text/i);
  });
});

describe("createGeminiImageProvider — response handling", () => {
  it("decodes the base64 image and returns the saved url", async () => {
    let received: Buffer | null = null;
    const spySave = async (bytes: Buffer) => {
      received = bytes;
      return "/generated/saved.png";
    };
    const r = await createGeminiImageProvider(async () => okInteraction, spySave).generateImage({
      prompt: "x",
      aspectRatio: "1:1",
    });
    expect(r.imageUrl).toBe("/generated/saved.png");
    expect(received!.toString()).toBe("fake-png");
  });

  it("throws when the response carries no image, so the composer falls back", async () => {
    const create = async () => ({});
    await expect(
      createGeminiImageProvider(create, save).generateImage({ prompt: "x", aspectRatio: "1:1" })
    ).rejects.toThrow(/no image/i);
  });

  it("propagates transport errors", async () => {
    const create = async () => {
      throw new Error("quota exceeded");
    };
    await expect(
      createGeminiImageProvider(create, save).generateImage({ prompt: "x", aspectRatio: "1:1" })
    ).rejects.toThrow("quota exceeded");
  });

  it("times out rather than hanging the request", async () => {
    const create = () => new Promise<never>(() => {});
    const provider = createGeminiImageProvider(create, save, { timeoutMs: 20 });
    await expect(
      provider.generateImage({ prompt: "x", aspectRatio: "1:1" })
    ).rejects.toThrow(/timed out/i);
  });
});
```

- [ ] **Step 7: Run test to verify it fails**

Run: `npx vitest run lib/ai/geminiImage.test.ts`
Expected: FAIL — cannot resolve `@/lib/ai/geminiImage`.

- [ ] **Step 8: Write the image provider**

Create `lib/ai/geminiImage.ts`:

```ts
import { GoogleGenAI } from "@google/genai";
import type { ImageProvider, ImageResult, ImageSpec } from "@/lib/ai/imageProvider";
import { saveGeneratedImage } from "@/lib/ai/imageStore";

const MODEL = "gemini-3.1-flash-image";
const DEFAULT_TIMEOUT_MS = 90_000;

/**
 * The poster overlays the headline in the DOM, and this model renders text well
 * enough to otherwise produce two competing headlines on one card.
 */
const STYLE_SUFFIX =
  "Editorial, modern, professional composition suitable for a LinkedIn post. " +
  "Contains absolutely no text, letters, words, numbers, or logos.";

/** The subset of the interaction response this provider reads. */
export interface GeminiInteraction {
  output_image?: { data?: string } | null;
}

export type CreateInteractionFn = (
  params: Record<string, unknown>
) => Promise<GeminiInteraction>;

export type SaveFn = (bytes: Buffer) => Promise<string>;

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Image generation timed out after ${ms}ms`)), ms);
    work.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}

/**
 * Builds an image provider over any `interactions.create`-shaped function.
 * Tests pass a fake; production passes the real SDK method.
 */
export function createGeminiImageProvider(
  create: CreateInteractionFn,
  save: SaveFn = saveGeneratedImage,
  opts: { timeoutMs?: number } = {}
): ImageProvider {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  return {
    async generateImage(spec: ImageSpec): Promise<ImageResult> {
      const interaction = await withTimeout(
        create({
          model: MODEL,
          input: `${spec.prompt}\n\n${STYLE_SUFFIX}`,
          response_format: {
            type: "image",
            mime_type: "image/png",
            aspect_ratio: spec.aspectRatio,
            // 1K, not 2K/4K: this renders in a card a few hundred pixels wide,
            // and image size is the main cost dial.
            image_size: "1K",
          },
        }),
        timeoutMs
      );

      const data = interaction.output_image?.data;
      if (!data) throw new Error("Gemini returned no image data");

      const imageUrl = await save(Buffer.from(data, "base64"));
      return { imageUrl };
    },
  };
}

/**
 * Production provider. Reads GEMINI_API_KEY from the environment.
 * Server-only — never import from a client component.
 */
export function geminiImageProvider(): ImageProvider {
  const ai = new GoogleGenAI({});
  return createGeminiImageProvider(
    (params) => ai.interactions.create(params as never) as Promise<GeminiInteraction>
  );
}
```

- [ ] **Step 9: Run test to verify it passes**

Run: `npx vitest run lib/ai/geminiImage.test.ts`
Expected: PASS — 6 tests.

If `ai.interactions` does not exist on the installed SDK version, check the surface before adapting:

Run: `node -e "const {GoogleGenAI}=require('@google/genai');console.log(Object.keys(new GoogleGenAI({})))"`

- [ ] **Step 10: Wire the live image layer into the factory**

In `lib/ai/index.ts`, add the import:

```ts
import { geminiImageProvider } from "@/lib/ai/geminiImage";
```

and replace the body of `getProvider()` with its final form:

```ts
export function getProvider(): AIProvider {
  const { textLive, imageLive } = selectLayers();
  const text = textLive ? claudeTextProvider() : mockText;
  const image = imageLive ? geminiImageProvider() : mockImage;
  return composeProvider(text, image, { textLive, imageLive });
}
```

- [ ] **Step 11: Ignore generated images**

Append to `.gitignore`:

```
# AI-generated post images
/public/generated
```

- [ ] **Step 12: Run tests and typecheck**

Run: `npm run test && npm run typecheck`
Expected: all PASS.

- [ ] **Step 13: Commit**

```bash
git add package.json package-lock.json lib/ai/imageStore.ts lib/ai/imageStore.test.ts lib/ai/geminiImage.ts lib/ai/geminiImage.test.ts lib/ai/index.ts .gitignore
git commit -m "feat: add live Gemini image provider with disk-backed storage"
```

---

### Task 7: Provider badge, env template, and docs

Surfaces what actually produced each draft, and documents the configuration. This is the only UI change in the plan.

**Files:**
- Modify: `app/(app)/studio/page.tsx`
- Create: `.env.example`
- Modify: `README.md`

**Interfaces:**
- Consumes: `GeneratedDraft.provider` (Task 1); `selectLayers` behaviour (Task 3).
- Produces: no new code interfaces.

- [ ] **Step 1: Add the badge to the draft card**

In `app/(app)/studio/page.tsx`, inside the draft `<Card>`, add a provider row directly above the `<textarea>`. Replace:

```tsx
            <div className="space-y-3 p-4">
              {draft.format === "image" && (
                <p className="text-xs text-muted">Image-only — this short caption sits on the image.</p>
              )}
```

with:

```tsx
            <div className="space-y-3 p-4">
              <ProviderBadge provider={draft.provider} />
              {draft.format === "image" && (
                <p className="text-xs text-muted">Image-only — this short caption sits on the image.</p>
              )}
```

- [ ] **Step 2: Write the badge component**

Add this at the bottom of `app/(app)/studio/page.tsx`, beside the file's other local components:

```tsx
function ProviderBadge({ provider }: { provider: GeneratedDraft["provider"] }) {
  const live: string[] = [];
  if (provider.text === "claude") live.push("Claude");
  if (provider.image === "gemini") live.push("Gemini");

  // Simulated copy is the honest signal to lead with — never present a mock
  // draft as if a real model wrote it.
  if (provider.text === "mock") {
    return (
      <p className="rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-600 dark:text-amber-400">
        Live AI unavailable — showing a simulated draft.
      </p>
    );
  }

  return (
    <p className="text-xs text-muted">
      Generated by {live.join(" + ")}
      {provider.image === "mock" && " · image unavailable, using a gradient poster"}
    </p>
  );
}
```

Add `GeneratedDraft` to the existing type import at the top of the file if it is not already there:

```ts
import type { GeneratedDraft } from "@/lib/types";
```

- [ ] **Step 3: Verify it compiles and the app runs**

Run: `npm run typecheck && npm run build`
Expected: no type errors, build succeeds.

Run: `npm run dev`, open `http://localhost:3000/studio`, type an idea, and click Generate.
Expected (with no keys set): a draft appears with the amber "Live AI unavailable — showing a simulated draft" notice, and the poster shows the CSS gradient. Stop the server.

- [ ] **Step 4: Write the env template**

Create `.env.example`:

```
# Text generation — Claude. Without this, copy falls back to the simulated provider.
ANTHROPIC_API_KEY=

# Image generation — Google Gemini (Nano Banana). Without this, posts use the
# CSS gradient poster instead of a generated image.
GEMINI_API_KEY=

# Optional overrides. Set either to "mock" to force the simulated provider for
# that layer even when its key is present — useful for tuning prompts without
# spending image credits. A layer can never be forced live without its key.
# PBOS_AI_TEXT=mock
# PBOS_AI_IMAGE=mock
```

Confirm `.env.local` cannot be committed:

Run: `grep -n "env" .gitignore`
Expected: if there is no match, append to `.gitignore`:

```
# local environment
.env.local
.env*.local
```

- [ ] **Step 5: Update the README**

In `README.md`, replace the "Simulated AI" bullet under **Architecture**:

```
- **Simulated AI** (`lib/ai/`) — `AIProvider` interface + `mockProvider`. Composes
  tone-aware post text and a generated visual descriptor. Swap in a real LLM by
  implementing the same interface.
```

with:

```
- **AI generation** (`lib/ai/`) — an `AIProvider` composed from two layers:
  a `TextProvider` (Claude `claude-opus-5`, grounded in the Brand Brain and
  returning schema-validated JSON) and an `ImageProvider` (Google Gemini
  `gemini-3.1-flash-image`, written to `public/generated/`). Each layer falls
  back independently to a deterministic simulated provider, so the app runs
  fully offline with no API keys and every draft reports which backend produced
  it.
```

And in the **Quick start** section, after `npm install`, add:

```
Copy `.env.example` to `.env.local` and add API keys to enable live generation.
Without keys the app runs fully simulated — every screen still works.
```

Update the **Notes & scope** bullet:

```
- No real LinkedIn/OAuth, database, or authentication — all simulated.
```

to:

```
- No real LinkedIn/OAuth, database, or authentication — all simulated.
- Video posts get a real AI-generated still as their poster frame; the play
  button and clip length remain simulated. No video model is called.
```

- [ ] **Step 6: Run the full suite**

Run: `npm run test && npm run typecheck && npm run build`
Expected: all PASS, build succeeds.

- [ ] **Step 7: Commit**

```bash
git add "app/(app)/studio/page.tsx" .env.example .gitignore README.md
git commit -m "feat: surface generation provider in Studio, document AI configuration"
```

---

## Manual verification with live keys

Not a task — do this once after Task 7, with real credentials, since no automated test may call a live API.

1. `cp .env.example .env.local` and fill in both keys.
2. `npm run dev`, open `/studio`.
3. Free-write an idea, format **Post with Image**, Generate. Expect: copy referencing your Brand Brain bio/company, "Generated by Claude + Gemini", and a real image on the poster with no text baked into it.
4. Check `ls public/generated/` — one new `.png`.
5. Switch to **Text-Only Post** and regenerate. Expect no new file (`text` format skips the image call).
6. In the **For You** tab, batch-generate 3 occasion posts. Expect all three back together in well under the sequential time, and three new files.
7. Set `PBOS_AI_IMAGE=mock`, restart, regenerate. Expect live copy on a gradient poster and "image unavailable" in the badge.
8. Set an invalid `ANTHROPIC_API_KEY`, restart, regenerate. Expect the amber simulated-draft notice, no crash, and an error logged in the server console.
