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

/** Pick a deterministic element based on a string seed (no Math.random). */
function pick<T>(arr: T[], seed: string): T {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  const idx = Math.abs(h) % arr.length;
  return arr[idx];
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

function hashtagsFor(input: string): string[] {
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
  const uniq = Array.from(new Set(words)).slice(0, 3);
  const tags = uniq.map(
    (w) => "#" + w.charAt(0).toUpperCase() + w.slice(1)
  );
  tags.push("#PBOS");
  return tags;
}

function buildVisual(input: string): VisualSpec {
  return {
    gradient: pick(GRADIENTS, input),
    headline: toTitle(input) || "Your idea, elevated",
    motif: pick(MOTIFS, input + "motif"),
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

/** Simulated content generator — deterministic, offline, tone-aware. */
export const mockProvider: AIProvider = {
  async generatePost(req: GenerateRequest): Promise<GeneratedDraft> {
    const base = (req.rewrite ? `${req.rewrite}: ${req.rawInput}` : req.rawInput).trim();
    const seed = base || "professional brand";

    let lines = [hook(req.tone, seed), "", ...body(seed, req.tone), "", cta(req.tone)];

    if (req.rewrite && /short|concise|tighten/i.test(req.rewrite)) {
      lines = [hook(req.tone, seed), "", body(seed, req.tone)[0], "", cta(req.tone)];
    }

    lines = applyEmoji(lines, req.tone, seed);

    return {
      text: lines.join("\n"),
      hashtags: hashtagsFor(seed),
      visual: buildVisual(seed),
    };
  },
};
