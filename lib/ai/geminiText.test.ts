import { describe, it, expect, vi } from "vitest";
import { createGeminiTextProvider } from "@/lib/ai/geminiText";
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

const good = {
  text: "Evals beat models.\n\nHere is why.",
  hashtags: ["#AppliedAI"],
  headline: "Evals Beat Models",
  gradient: ["#6d4aff", "#a855f7"],
  motif: "arc",
  imagePrompt: "An abstract illustration of measurement.",
  videoDurationSec: null,
};

const ok = { text: JSON.stringify(good) };

describe("createGeminiTextProvider — request shape", () => {
  it("asks for JSON against a schema on the free-tier flash model", async () => {
    const generate = vi.fn(async (_p: Record<string, unknown>) => ok);
    await createGeminiTextProvider(generate).generateText(req);

    const p = generate.mock.calls[0][0] as Record<string, any>;
    expect(p.model).toBe("gemini-3-flash-preview");
    expect(p.config.responseMimeType).toBe("application/json");
    expect(p.config.responseJsonSchema).toBeDefined();
    // $schema is not accepted by the API and must be stripped.
    expect(p.config.responseJsonSchema).not.toHaveProperty("$schema");
  });

  it("puts grounding in systemInstruction and the volatile idea in contents", async () => {
    const generate = vi.fn(async (_p: Record<string, unknown>) => ok);
    await createGeminiTextProvider(generate).generateText(req);

    const p = generate.mock.calls[0][0] as Record<string, any>;
    expect(p.config.systemInstruction).toContain("Aneesh Kumar");
    expect(p.config.systemInstruction).not.toContain("evaluation harnesses");
    expect(p.contents).toContain("evaluation harnesses");
  });
});

describe("createGeminiTextProvider — response mapping", () => {
  it("parses the JSON payload onto a TextDraft", async () => {
    const d = await createGeminiTextProvider(async () => ok).generateText(req);
    expect(d.text).toBe(good.text);
    expect(d.hashtags).toEqual(["#AppliedAI"]);
    expect(d.headline).toBe("Evals Beat Models");
    expect(d.gradient).toEqual(["#6d4aff", "#a855f7"]);
    expect(d.motif).toBe("arc");
    expect(d.videoDurationSec).toBeNull();
  });

  it("tolerates a markdown-fenced JSON payload", async () => {
    const fenced = { text: "```json\n" + JSON.stringify(good) + "\n```" };
    const d = await createGeminiTextProvider(async () => fenced).generateText(req);
    expect(d.headline).toBe("Evals Beat Models");
  });
});

describe("createGeminiTextProvider — failure modes", () => {
  it("throws on an empty response so the composer can fall back", async () => {
    await expect(
      createGeminiTextProvider(async () => ({ text: "" })).generateText(req)
    ).rejects.toThrow(/empty/i);
  });

  it("throws on unparseable output", async () => {
    await expect(
      createGeminiTextProvider(async () => ({ text: "not json at all" })).generateText(req)
    ).rejects.toThrow(/json/i);
  });

  it("throws when the payload does not satisfy the schema", async () => {
    const bad = { text: JSON.stringify({ ...good, motif: "sparkles" }) };
    await expect(createGeminiTextProvider(async () => bad).generateText(req)).rejects.toThrow(
      /schema/i
    );
  });

  it("propagates transport errors", async () => {
    await expect(
      createGeminiTextProvider(async () => {
        throw new Error("quota exceeded");
      }).generateText(req)
    ).rejects.toThrow("quota exceeded");
  });
});
