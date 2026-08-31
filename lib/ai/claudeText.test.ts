import { describe, it, expect, vi } from "vitest";
import { createClaudeTextProvider, classifyAnthropicError } from "@/lib/ai/claudeText";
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

const goodOutput = {
  text: "Evals beat models.\n\nHere is why.",
  hashtags: ["#AppliedAI"],
  headline: "Evals Beat Models",
  gradient: ["#6d4aff", "#a855f7"] as [string, string],
  motif: "arc" as const,
  imagePrompt: "An abstract illustration of measurement instruments.",
  videoDurationSec: null,
};

const ok = { stop_reason: "end_turn", parsed_output: goodOutput };

describe("createClaudeTextProvider — request shape", () => {
  it("sends the pinned model, adaptive thinking, medium effort, and a schema format", async () => {
    const parse = vi.fn(async (_p: Record<string, unknown>) => ok);
    await createClaudeTextProvider(parse).generateText(req);

    const params = parse.mock.calls[0][0] as Record<string, any>;
    expect(params.model).toBe("claude-opus-5");
    expect(params.thinking).toEqual({ type: "adaptive" });
    expect(params.output_config.effort).toBe("medium");
    expect(params.output_config.format).toBeDefined();
  });

  it("puts the stable grounding in a cached system block and the volatile idea in the user message", async () => {
    const parse = vi.fn(async (_p: Record<string, unknown>) => ok);
    await createClaudeTextProvider(parse).generateText(req);

    const params = parse.mock.calls[0][0] as Record<string, any>;
    // System must be a block array so the cache breakpoint can be attached.
    expect(Array.isArray(params.system)).toBe(true);
    expect(params.system[0].cache_control).toEqual({ type: "ephemeral" });
    expect(params.system[0].text).toContain("Aneesh Kumar");
    // The idea must NOT be in the cached prefix.
    expect(params.system[0].text).not.toContain("evaluation harnesses");
    expect(params.messages[0].role).toBe("user");
    expect(params.messages[0].content).toContain("evaluation harnesses");
  });
});

describe("createClaudeTextProvider — response mapping", () => {
  it("maps parsed output onto a TextDraft", async () => {
    const d = await createClaudeTextProvider(async () => ok).generateText(req);
    expect(d.text).toBe(goodOutput.text);
    expect(d.hashtags).toEqual(["#AppliedAI"]);
    expect(d.headline).toBe("Evals Beat Models");
    expect(d.gradient).toEqual(["#6d4aff", "#a855f7"]);
    expect(d.motif).toBe("arc");
    expect(d.imagePrompt).toBe(goodOutput.imagePrompt);
    expect(d.videoDurationSec).toBeNull();
  });
});

describe("createClaudeTextProvider — failure modes", () => {
  it("throws when parsed_output is null so the composer can fall back", async () => {
    const parse = async () => ({ stop_reason: "end_turn", parsed_output: null });
    await expect(createClaudeTextProvider(parse).generateText(req)).rejects.toThrow(/schema/i);
  });

  it("throws on a refusal, which returns successfully with no usable content", async () => {
    const parse = async () => ({
      stop_reason: "refusal",
      parsed_output: null,
      stop_details: { type: "refusal", category: "cyber", explanation: "no" },
    });
    await expect(createClaudeTextProvider(parse).generateText(req)).rejects.toThrow(/refus/i);
  });

  it("propagates transport errors rather than swallowing them", async () => {
    const parse = async () => {
      throw new Error("connection reset");
    };
    await expect(createClaudeTextProvider(parse).generateText(req)).rejects.toThrow("connection reset");
  });
});

describe("classifyAnthropicError", () => {
  // Real SDK errors are matched by instanceof first; these cover the status
  // fallback, which every SDK error also satisfies via its `status` field.
  it("names auth, rate-limit, and other API failures distinctly", () => {
    expect(classifyAnthropicError({ status: 401 })).toBe("auth");
    expect(classifyAnthropicError({ status: 403 })).toBe("auth");
    expect(classifyAnthropicError({ status: 429 })).toBe("rate_limit");
    expect(classifyAnthropicError({ status: 500 })).toBe("api_500");
    expect(classifyAnthropicError({ status: 400 })).toBe("api_400");
  });

  it("distinguishes a non-API failure", () => {
    expect(classifyAnthropicError(new Error("connection reset"))).toBe("unknown");
    expect(classifyAnthropicError(undefined)).toBe("unknown");
  });
});
