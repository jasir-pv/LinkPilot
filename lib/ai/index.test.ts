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
