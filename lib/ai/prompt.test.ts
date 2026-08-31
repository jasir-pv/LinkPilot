import { describe, it, expect } from "vitest";
import {
  PostDraftSchema,
  buildSystemPrompt,
  buildUserPrompt,
  normalizeNewlines,
  toneRubric,
} from "@/lib/ai/prompt";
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

  it("rejects a gradient that is not exactly two colours", () => {
    const withColours = (gradient: string[]) =>
      PostDraftSchema.safeParse({
        text: "x",
        hashtags: [],
        headline: "y",
        gradient,
        motif: "arc",
        imagePrompt: "z",
        videoDurationSec: null,
      }).success;
    expect(withColours(["#000000"])).toBe(false);
    expect(withColours(["#000000", "#ffffff", "#ff0000"])).toBe(false);
    expect(withColours(["#000000", "#ffffff"])).toBe(true);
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

describe("normalizeNewlines", () => {
  it("converts a literal backslash-n sequence into a real newline", () => {
    // Observed live: Gemini returned "line one.\\n\\nline two." inside the JSON.
    const raw = "line one." + String.raw`\n\n` + "line two.";
    expect(raw).toContain("\\n");
    const out = normalizeNewlines(raw);
    expect(out).toBe("line one.\n\nline two.");
    expect(out).not.toContain("\\n");
  });

  it("leaves real newlines untouched", () => {
    expect(normalizeNewlines("a\n\nb")).toBe("a\n\nb");
  });

  it("normalises CRLF", () => {
    expect(normalizeNewlines("a\r\nb")).toBe("a\nb");
  });
});
