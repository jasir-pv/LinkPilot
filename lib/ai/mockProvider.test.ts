import { describe, it, expect } from "vitest";
import { mockProvider } from "@/lib/ai/mockProvider";
import type { ToneProfile } from "@/lib/types";

const baseTone: ToneProfile = { formality: 50, energy: 50, emoji: 0 };

describe("mockProvider.generatePost", () => {
  it("returns non-empty text, at least one hashtag, and a visual", async () => {
    const draft = await mockProvider.generatePost({
      source: "text",
      rawInput: "How consistency beats motivation when building a brand.",
      tone: baseTone,
    });
    expect(draft.text.trim().length).toBeGreaterThan(0);
    expect(draft.hashtags.length).toBeGreaterThanOrEqual(1);
    expect(draft.visual.gradient).toHaveLength(2);
    expect(draft.visual.headline.length).toBeGreaterThan(0);
  });

  it("adds emoji when the tone is emoji-forward and omits them otherwise", async () => {
    const req = {
      source: "text" as const,
      rawInput: "Lessons from scaling a remote engineering team.",
    };
    const plain = await mockProvider.generatePost({ ...req, tone: { ...baseTone, emoji: 0 } });
    const emojiful = await mockProvider.generatePost({ ...req, tone: { ...baseTone, emoji: 90 } });
    const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    expect(emojiRegex.test(plain.text)).toBe(false);
    expect(emojiRegex.test(emojiful.text)).toBe(true);
  });

  it("is deterministic for the same input", async () => {
    const req = {
      source: "text" as const,
      rawInput: "Why documentation is a growth lever.",
      tone: baseTone,
    };
    const a = await mockProvider.generatePost(req);
    const b = await mockProvider.generatePost(req);
    expect(a.text).toBe(b.text);
    expect(a.visual.gradient).toEqual(b.visual.gradient);
  });

  it("produces shorter output when asked to tighten", async () => {
    const long = await mockProvider.generatePost({
      source: "text",
      rawInput: "A long reflection on building in public over five years.",
      tone: baseTone,
    });
    const short = await mockProvider.generatePost({
      source: "text",
      rawInput: "A long reflection on building in public over five years.",
      rewrite: "make it shorter",
      tone: baseTone,
    });
    expect(short.text.length).toBeLessThan(long.text.length);
  });
});

describe("mockProvider formats", () => {
  const req = { source: "text" as const, rawInput: "Why writing is thinking.", tone: baseTone };

  it("image-only produces a single short caption line and no body bullets", async () => {
    const d = await mockProvider.generatePost({ ...req, format: "image" });
    expect(d.format).toBe("image");
    expect(d.text.includes("→")).toBe(false);
    expect(d.text.split("\n").filter((l) => l.trim()).length).toBe(1);
    expect(d.videoDurationSec).toBeNull();
  });

  it("text-only still returns a visual object but is marked text format", async () => {
    const d = await mockProvider.generatePost({ ...req, format: "text" });
    expect(d.format).toBe("text");
    expect(d.visual.gradient).toHaveLength(2);
    expect(d.videoDurationSec).toBeNull();
  });

  it("video format sets a positive clip duration", async () => {
    const d = await mockProvider.generatePost({ ...req, format: "video" });
    expect(d.format).toBe("video");
    expect(d.videoDurationSec).toBeGreaterThan(0);
  });
});

describe("mockProvider occasions", () => {
  it("weaves the occasion into the caption, hashtags, and visual headline", async () => {
    const d = await mockProvider.generatePost({
      source: "text",
      rawInput: "",
      tone: { formality: 30, energy: 75, emoji: 0 },
      occasion: { name: "Diwali", blurb: "Festival of lights" },
      topics: ["Applied AI"],
      format: "image_text",
    });
    expect(d.text).toContain("Diwali");
    expect(d.visual.headline).toBe("Diwali");
    expect(d.hashtags).toContain("#Diwali");
  });
});
