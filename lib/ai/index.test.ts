import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { getProvider, aiAvailability, resolveLayers } from "@/lib/ai";

const KEYS = [
  "ANTHROPIC_API_KEY",
  "GEMINI_API_KEY",
  "CLOUDFLARE_ACCOUNT_ID",
  "CLOUDFLARE_API_TOKEN",
  "PBOS_AI_TEXT",
  "PBOS_AI_IMAGE",
] as const;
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

describe("aiAvailability", () => {
  it("reports nothing available with no keys", () => {
    expect(aiAvailability()).toEqual({ claude: false, gemini: false, cloudflare: false });
  });

  it("reports each provider independently", () => {
    process.env.ANTHROPIC_API_KEY = "sk-ant-x";
    process.env.GEMINI_API_KEY = "gem-x";
    expect(aiAvailability()).toEqual({ claude: true, gemini: true, cloudflare: false });
  });

  it("requires BOTH cloudflare values, since one alone cannot make a request", () => {
    process.env.CLOUDFLARE_ACCOUNT_ID = "acct";
    expect(aiAvailability().cloudflare).toBe(false);
    process.env.CLOUDFLARE_API_TOKEN = "tok";
    expect(aiAvailability().cloudflare).toBe(true);
  });

  it("treats a whitespace-only key as absent", () => {
    process.env.GEMINI_API_KEY = "   ";
    expect(aiAvailability().gemini).toBe(false);
  });
});

describe("resolveLayers — the user's setting wins when its key exists", () => {
  it("honours an explicit choice", () => {
    process.env.GEMINI_API_KEY = "gem-x";
    process.env.CLOUDFLARE_ACCOUNT_ID = "acct";
    process.env.CLOUDFLARE_API_TOKEN = "tok";
    expect(resolveLayers({ text: "gemini", image: "cloudflare" })).toEqual({
      text: "gemini",
      image: "cloudflare",
    });
  });

  it("falls back to mock when the chosen provider has no key", () => {
    // Chose Claude, but only a Gemini key exists — must not silently use Gemini.
    process.env.GEMINI_API_KEY = "gem-x";
    expect(resolveLayers({ text: "claude", image: "cloudflare" })).toEqual({
      text: "mock",
      image: "mock",
    });
  });

  it("respects an explicit mock choice even when keys exist", () => {
    process.env.GEMINI_API_KEY = "gem-x";
    expect(resolveLayers({ text: "mock", image: "mock" })).toEqual({
      text: "mock",
      image: "mock",
    });
  });
});

describe("resolveLayers — env default applies when no choice is given", () => {
  it("uses PBOS_AI_TEXT / PBOS_AI_IMAGE", () => {
    process.env.GEMINI_API_KEY = "gem-x";
    process.env.PBOS_AI_TEXT = "gemini";
    expect(resolveLayers({}).text).toBe("gemini");
  });

  it("auto-selects the only available provider when nothing is specified", () => {
    process.env.ANTHROPIC_API_KEY = "sk-ant-x";
    expect(resolveLayers({}).text).toBe("claude");
  });

  it("prefers claude over gemini for text when both keys exist", () => {
    process.env.ANTHROPIC_API_KEY = "sk-ant-x";
    process.env.GEMINI_API_KEY = "gem-x";
    expect(resolveLayers({}).text).toBe("claude");
  });

  it("prefers cloudflare over gemini for images when both exist", () => {
    process.env.GEMINI_API_KEY = "gem-x";
    process.env.CLOUDFLARE_ACCOUNT_ID = "acct";
    process.env.CLOUDFLARE_API_TOKEN = "tok";
    expect(resolveLayers({}).image).toBe("cloudflare");
  });

  it("resolves to mock when nothing is configured", () => {
    expect(resolveLayers({})).toEqual({ text: "mock", image: "mock" });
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
