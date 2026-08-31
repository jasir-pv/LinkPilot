import type { AIProvider } from "@/lib/ai/provider";
import { mockText } from "@/lib/ai/mockText";
import type { GenerateRequest, GeneratedDraft } from "@/lib/types";

/**
 * Temporary shim so the routes keep working until `compose.ts` replaces it.
 * Deleted in the task that introduces the provider factory.
 */
export const mockProvider: AIProvider = {
  async generatePost(req: GenerateRequest): Promise<GeneratedDraft> {
    const d = await mockText.generateText(req);
    return {
      text: d.text,
      hashtags: d.hashtags,
      visual: { gradient: d.gradient, headline: d.headline, motif: d.motif, imageUrl: null },
      format: req.format ?? "image_text",
      videoDurationSec: d.videoDurationSec,
      provider: { text: "mock", image: "none" },
    };
  },
};
