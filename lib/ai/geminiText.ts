import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import type { TextProvider, TextDraft } from "@/lib/ai/textProvider";
import { PostDraftSchema, buildSystemPrompt, buildUserPrompt, normalizeNewlines } from "@/lib/ai/prompt";
import type { GenerateRequest } from "@/lib/types";

/**
 * The free-tier text model. Image generation on Gemini has zero free-tier
 * quota, but text does — which is why this provider exists alongside Claude.
 */
const MODEL = "gemini-3-flash-preview";

/** The subset of the SDK response this provider reads. */
export interface GeminiTextResponse {
  text?: string;
}

/** Injectable seam: the real implementation is `ai.models.generateContent`. */
export type GenerateContentFn = (
  params: Record<string, unknown>
) => Promise<GeminiTextResponse>;

/**
 * JSON Schema for the response, derived from the same zod schema Claude uses so
 * there is one source of truth. `$schema` is stripped because the API rejects it.
 */
function responseSchema(): Record<string, unknown> {
  const schema = z.toJSONSchema(PostDraftSchema, { io: "output" }) as Record<string, unknown>;
  delete schema.$schema;
  return schema;
}

/** Models sometimes wrap JSON in a markdown fence despite being asked not to. */
function stripFence(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  return (fenced ? fenced[1] : raw).trim();
}

export function createGeminiTextProvider(generate: GenerateContentFn): TextProvider {
  return {
    async generateText(req: GenerateRequest): Promise<TextDraft> {
      const response = await generate({
        model: MODEL,
        contents: buildUserPrompt(req),
        config: {
          // Grounding goes in the system instruction, the volatile idea in
          // contents — same split as the Claude provider.
          systemInstruction: buildSystemPrompt(req),
          responseMimeType: "application/json",
          responseJsonSchema: responseSchema(),
        },
      });

      const raw = (response.text ?? "").trim();
      if (!raw) throw new Error("Gemini returned an empty response");

      let parsed: unknown;
      try {
        parsed = JSON.parse(stripFence(raw));
      } catch {
        throw new Error("Gemini returned output that is not valid JSON");
      }

      const result = PostDraftSchema.safeParse(parsed);
      if (!result.success) {
        throw new Error(`Gemini output failed schema validation: ${result.error.message}`);
      }

      const out = result.data;
      return {
        text: normalizeNewlines(out.text),
        hashtags: out.hashtags,
        headline: out.headline,
        gradient: [out.gradient[0], out.gradient[1]],
        motif: out.motif,
        imagePrompt: out.imagePrompt,
        videoDurationSec: out.videoDurationSec,
      };
    },
  };
}

/**
 * Production provider. Reads GEMINI_API_KEY from the environment.
 * Server-only — never import from a client component.
 */
export function geminiTextProvider(): TextProvider {
  const ai = new GoogleGenAI({});
  return createGeminiTextProvider(
    (params) => ai.models.generateContent(params as never) as Promise<GeminiTextResponse>
  );
}
