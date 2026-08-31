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
