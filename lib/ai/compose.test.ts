import { describe, it, expect, vi } from "vitest";
import { composeProvider } from "@/lib/ai/compose";
import { mockText } from "@/lib/ai/mockText";
import { mockImage } from "@/lib/ai/mockImage";
import type { TextProvider } from "@/lib/ai/textProvider";
import type { ImageProvider, ImageSpec } from "@/lib/ai/imageProvider";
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
    const p = composeProvider(liveText, liveImage, { textId: "claude", imageId: "gemini" });
    const d = await p.generatePost({ ...req, format: "image_text" });
    expect(d.text).toBe("Live copy.");
    expect(d.visual.imageUrl).toBe("/generated/live.png");
    expect(d.visual.headline).toBe("Live Headline");
    expect(d.provider).toEqual({ text: "claude", image: "gemini" });
  });
});

describe("composeProvider — per-layer fallback", () => {
  it("falls back to mock copy when the text provider throws, keeping the app usable", async () => {
    const p = composeProvider(brokenText, liveImage, { textId: "claude", imageId: "gemini" });
    const d = await p.generatePost({ ...req, format: "image_text" });
    expect(d.text.trim().length).toBeGreaterThan(0);
    expect(d.provider.text).toBe("mock");
  });

  it("keeps live copy and drops to the gradient when only the image provider throws", async () => {
    const p = composeProvider(liveText, brokenImage, { textId: "claude", imageId: "gemini" });
    const d = await p.generatePost({ ...req, format: "image_text" });
    expect(d.text).toBe("Live copy.");
    expect(d.visual.imageUrl).toBeNull();
    expect(d.visual.gradient).toEqual(["#000000", "#ffffff"]);
    expect(d.provider).toEqual({ text: "claude", image: "mock" });
  });

  it("never throws even when both layers fail", async () => {
    const p = composeProvider(brokenText, brokenImage, { textId: "claude", imageId: "gemini" });
    const d = await p.generatePost({ ...req, format: "image_text" });
    expect(d.provider).toEqual({ text: "mock", image: "mock" });
    expect(d.text.trim().length).toBeGreaterThan(0);
  });
});

describe("composeProvider — image policy by format", () => {
  it("never calls the image provider for the text format", async () => {
    const spy = vi.fn(async (_spec: ImageSpec) => ({ imageUrl: "/generated/x.png" }));
    const p = composeProvider(liveText, { generateImage: spy }, { textId: "claude", imageId: "gemini" });
    const d = await p.generatePost({ ...req, format: "text" });
    expect(spy).not.toHaveBeenCalled();
    expect(d.provider.image).toBe("none");
    expect(d.visual.imageUrl).toBeNull();
  });

  it("requests a 16:9 frame for video and 1:1 otherwise", async () => {
    const spy = vi.fn(async (_spec: ImageSpec) => ({ imageUrl: "/generated/x.png" }));
    const p = composeProvider(liveText, { generateImage: spy }, { textId: "claude", imageId: "gemini" });
    await p.generatePost({ ...req, format: "video" });
    expect(spy.mock.calls[0][0].aspectRatio).toBe("16:9");
    await p.generatePost({ ...req, format: "image" });
    expect(spy.mock.calls[1][0].aspectRatio).toBe("1:1");
  });

  it("reports the ids it was given, so a mock layer is never labelled live", async () => {
    const p = composeProvider(mockText, mockImage, { textId: "mock", imageId: "mock" });
    const d = await p.generatePost({ ...req, format: "image_text" });
    expect(d.provider).toEqual({ text: "mock", image: "mock" });
  });

  it("defaults the format to image_text when none is given", async () => {
    const p = composeProvider(liveText, liveImage, { textId: "claude", imageId: "gemini" });
    const d = await p.generatePost(req);
    expect(d.format).toBe("image_text");
  });
});
