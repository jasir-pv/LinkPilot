import type {
  AIProvider,
} from "@/lib/ai/provider";
import type {
  GenerateRequest,
  GeneratedDraft,
  ToneProfile,
  VisualSpec,
} from "@/lib/types";

const GRADIENTS: [string, string][] = [
  ["#6d4aff", "#a855f7"],
  ["#0ea5e9", "#6366f1"],
  ["#f97316", "#db2777"],
  ["#10b981", "#0ea5e9"],
  ["#8b5cf6", "#ec4899"],
];

const MOTIFS = ["arc", "grid", "waves", "orbit", "beam"];

const EMOJI_POOL = ["🚀", "💡", "📈", "✨", "🔑", "🎯", "🧠", "⚡"];

/** Deterministic hash of a string seed (no Math.random). */
function seededInt(seed: string, mod: number): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return Math.abs(h) % mod;
}

/** Pick a deterministic element based on a string seed. */
function pick<T>(arr: T[], seed: string): T {
  return arr[seededInt(seed, arr.length)];
}

function firstSentence(input: string): string {
  const trimmed = input.trim().replace(/\s+/g, " ");
  const m = trimmed.match(/^(.*?[.!?])(\s|$)/);
  const s = m ? m[1] : trimmed;
  return s.length > 90 ? s.slice(0, 87) + "…" : s;
}

function toTitle(input: string): string {
  const words = firstSentence(input)
    .replace(/[.!?]+$/, "")
    .split(" ")
    .slice(0, 6);
  return words
    .map((w) => (w.length > 2 ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

function hook(tone: ToneProfile, input: string): string {
  const title = toTitle(input);
  if (tone.formality >= 66) {
    return `A perspective on ${title.toLowerCase()}.`;
  }
  if (tone.energy >= 66) {
    return `Here's something I can't stop thinking about: ${title.toLowerCase()}.`;
  }
  return `${title}. Here's what I've learned.`;
}

function body(input: string, tone: ToneProfile): string[] {
  const idea = firstSentence(input);
  const lines: string[] = [];
  lines.push(idea);
  if (tone.formality >= 66) {
    lines.push(
      "Three observations stand out from recent work in this space, and each reframes how teams should approach the problem."
    );
  } else {
    lines.push(
      "I broke it down into a few takeaways that changed how I think about it:"
    );
  }
  lines.push("→ Start with the outcome, not the tooling.");
  lines.push("→ Consistency compounds faster than intensity.");
  lines.push("→ Share the work-in-progress, not just the polished result.");
  return lines;
}

function cta(tone: ToneProfile): string {
  if (tone.energy >= 50) {
    return tone.emoji >= 40 ? "What would you add? 👇" : "What would you add?";
  }
  return "Curious how others are approaching this — open to perspectives.";
}

function pascal(word: string): string {
  return word
    .replace(/[^a-z0-9]/gi, "")
    .replace(/^./, (c) => c.toUpperCase());
}

function hashtagsFor(
  input: string,
  occasion?: { name: string } | null,
  topics: string[] = []
): string[] {
  const stop = new Set([
    "the",
    "and",
    "for",
    "with",
    "that",
    "this",
    "from",
    "about",
    "into",
    "your",
    "our",
  ]);
  const words = input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3 && !stop.has(w));
  const tags: string[] = [];
  if (occasion) tags.push("#" + pascal(occasion.name));
  for (const t of topics.slice(0, 1)) tags.push("#" + pascal(t));
  for (const w of Array.from(new Set(words)).slice(0, 2)) {
    tags.push("#" + pascal(w));
  }
  tags.push("#PBOS");
  return Array.from(new Set(tags)).slice(0, 4);
}

/** Occasion-aware opening line — emoji added later by applyEmoji. */
function occasionHook(
  occasion: { name: string },
  tone: ToneProfile,
  topics: string[]
): string {
  const topic = topics[0]?.toLowerCase();
  if (tone.formality >= 66) {
    return `As we mark ${occasion.name}, a reflection${topic ? ` on ${topic}` : ""}.`;
  }
  if (tone.energy >= 60) {
    return `Happy ${occasion.name}!${topic ? ` Here's what it means for ${topic}.` : ""}`;
  }
  return `${occasion.name} is a good moment to pause${topic ? ` and think about ${topic}` : ""}.`;
}

function buildVisual(input: string, occasion?: { name: string } | null): VisualSpec {
  const seed = occasion?.name ?? input;
  return {
    gradient: pick(GRADIENTS, seed),
    headline: occasion?.name ?? (toTitle(input) || "Your idea, elevated"),
    motif: pick(MOTIFS, seed + "motif"),
  };
}

function applyEmoji(lines: string[], tone: ToneProfile, seed: string): string[] {
  if (tone.emoji < 40) return lines;
  const e1 = pick(EMOJI_POOL, seed);
  const e2 = pick(EMOJI_POOL, seed + "2");
  const out = [...lines];
  out[0] = `${e1} ${out[0]}`;
  if (tone.emoji >= 70 && out.length > 2) {
    out[2] = `${out[2]} ${e2}`;
  }
  return out;
}

/** Simulated content generator — deterministic, offline, tone- and format-aware. */
export const mockProvider: AIProvider = {
  async generatePost(req: GenerateRequest): Promise<GeneratedDraft> {
    const format = req.format ?? "image_text";
    const topics = req.topics ?? [];
    const occasion = req.occasion ?? null;
    const base = (req.rewrite ? `${req.rewrite}: ${req.rawInput}` : req.rawInput).trim();
    const seed = base || occasion?.name || "professional brand";

    const hookLine = occasion
      ? occasionHook(occasion, req.tone, topics)
      : hook(req.tone, seed);
    const bodyLines = body(seed, req.tone);
    const ctaLine = cta(req.tone);

    let lines: string[];
    let videoDurationSec: number | null = null;

    if (format === "image") {
      // Image-only: just a short overlay-style caption line.
      lines = [hookLine];
    } else if (format === "video") {
      // Video: a tight caption plus a simulated clip length.
      lines = [hookLine, "", bodyLines[0], "", ctaLine];
      videoDurationSec = 15 + seededInt(seed, 4) * 10; // 15 / 25 / 35 / 45
    } else {
      // text and image_text share the full caption.
      lines = [hookLine, "", ...bodyLines, "", ctaLine];
      if (req.rewrite && /short|concise|tighten/i.test(req.rewrite)) {
        lines = [hookLine, "", bodyLines[0], "", ctaLine];
      }
    }

    lines = applyEmoji(lines, req.tone, seed);

    return {
      text: lines.join("\n"),
      hashtags: hashtagsFor(seed, occasion, topics),
      visual: buildVisual(seed, occasion),
      format,
      videoDurationSec,
      provider: { text: "mock", image: "none" },
    };
  },
};
