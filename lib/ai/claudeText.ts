import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { TextProvider, TextDraft } from "@/lib/ai/textProvider";
import { PostDraftSchema, buildSystemPrompt, buildUserPrompt, normalizeNewlines } from "@/lib/ai/prompt";
import type { PostDraftOutput } from "@/lib/ai/prompt";
import type { GenerateRequest } from "@/lib/types";

/** The subset of the SDK response this provider reads. */
export interface ClaudeParseResponse {
  stop_reason?: string | null;
  parsed_output?: PostDraftOutput | null;
  stop_details?: { type: string; category?: string | null; explanation?: string } | null;
}

/** Injectable seam: the real implementation is `client.messages.parse`. */
export type ParseFn = (params: Record<string, unknown>) => Promise<ClaudeParseResponse>;

const MODEL = "claude-opus-5";

/**
 * Classifies a failure for logging, most-specific first. Retryable causes
 * (rate limit, 5xx) are worth distinguishing from permanent ones (bad key,
 * malformed request) when reading server logs. The composer falls back either
 * way — this only decides what the log line says.
 */
export function classifyAnthropicError(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) return "auth";
  if (err instanceof Anthropic.RateLimitError) return "rate_limit";
  if (err instanceof Anthropic.APIError) return `api_${err.status ?? "unknown"}`;
  // Every SDK error also carries `status`; this covers it without instanceof.
  const status = (err as { status?: unknown } | null | undefined)?.status;
  if (typeof status === "number") {
    if (status === 401 || status === 403) return "auth";
    if (status === 429) return "rate_limit";
    return `api_${status}`;
  }
  return "unknown";
}

/** Calls the API, logging a classified reason before rethrowing. */
async function callParse(
  parse: ParseFn,
  params: Record<string, unknown>
): Promise<ClaudeParseResponse> {
  try {
    return await parse(params);
  } catch (err) {
    console.error(`[ai] Claude request failed (${classifyAnthropicError(err)}):`, err);
    throw err;
  }
}

/**
 * Builds a text provider over any `messages.parse`-shaped function. Tests pass
 * a fake; production passes the real SDK method.
 */
export function createClaudeTextProvider(parse: ParseFn): TextProvider {
  return {
    async generateText(req: GenerateRequest): Promise<TextDraft> {
      const response = await callParse(parse, {
        model: MODEL,
        max_tokens: 16000,
        thinking: { type: "adaptive" },
        // The system prompt is the stable cached prefix; the user message holds
        // everything volatile. See prompt.ts for why that split matters.
        system: [
          {
            type: "text",
            text: buildSystemPrompt(req),
            cache_control: { type: "ephemeral" },
          },
        ],
        messages: [{ role: "user", content: buildUserPrompt(req) }],
        output_config: {
          effort: "medium",
          format: zodOutputFormat(PostDraftSchema),
        },
      });

      // A refusal returns HTTP 200 with no usable content.
      if (response.stop_reason === "refusal") {
        const category = response.stop_details?.category ?? "unspecified";
        throw new Error(`Claude refused the request (category: ${category})`);
      }

      // Null parsed_output means the response did not satisfy the schema.
      const out = response.parsed_output;
      if (!out) {
        throw new Error("Claude returned no schema-valid output");
      }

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
 * Production provider. Reads ANTHROPIC_API_KEY from the environment.
 * Server-only — never import from a client component.
 */
export function claudeTextProvider(): TextProvider {
  const client = new Anthropic({
    // The SDK default is 10 minutes, which would hang the Studio on a stuck call.
    timeout: 60_000,
    maxRetries: 2,
  });
  return createClaudeTextProvider(
    (params) => client.messages.parse(params as never) as Promise<ClaudeParseResponse>
  );
}
