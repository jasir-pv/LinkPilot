import { z } from "zod";
import type { GenerateRequest, PostFormat, ToneProfile } from "@/lib/types";

/** The exact shape Claude must return. Kept in sync with `TextDraft`. */
export const PostDraftSchema = z.object({
  text: z.string(),
  hashtags: z.array(z.string()).max(4),
  headline: z.string(),
  // A fixed-length array, not z.tuple: zod emits `items: false` for tuples,
  // which the Anthropic schema validator rejects.
  gradient: z.array(z.string()).length(2),
  motif: z.enum(["arc", "grid", "waves", "orbit", "beam"]),
  imagePrompt: z.string(),
  videoDurationSec: z.number().nullable(),
});

export type PostDraftOutput = z.infer<typeof PostDraftSchema>;

/**
 * Models sometimes emit the two-character sequence `\n` inside a JSON string
 * instead of a real newline, which then renders literally in the composer.
 * Observed live from Gemini; normalised for every provider defensively.
 */
export function normalizeNewlines(text: string): string {
  return text.replace(/\\r\\n/g, "\n").replace(/\\n/g, "\n").replace(/\r\n/g, "\n");
}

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
    'Ban generic LinkedIn filler: no "game-changer", no "I\'m humbled", no "thoughts?" sign-off, no engagement bait.',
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
    "- `gradient`: exactly two hex colours that suit the subject and contrast with white text.",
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
  if (idea) parts.push("", "Their idea, in their own words:", idea);
  else if (!req.occasion) parts.push("", "Write about one of their expertise topics.");

  if (req.rewrite) {
    parts.push("", `Revise according to this instruction: ${req.rewrite}`);
  }

  return parts.join("\n");
}
