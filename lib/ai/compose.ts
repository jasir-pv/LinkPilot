import type { AIProvider } from "@/lib/ai/provider";
import type { TextProvider, TextDraft } from "@/lib/ai/textProvider";
import type { ImageProvider } from "@/lib/ai/imageProvider";
import { mockText } from "@/lib/ai/mockText";
import type {
  GenerateRequest,
  GeneratedDraft,
  ImageProviderId,
  PostFormat,
  ProviderTrace,
  TextProviderId,
} from "@/lib/types";

/** Text-only posts show no visual, so generating one would be pure waste. */
export function needsImage(format: PostFormat): boolean {
  return format !== "text";
}

/** Video poster frames are 16:9; every other visual is square. */
export function aspectFor(format: PostFormat): "1:1" | "16:9" {
  return format === "video" ? "16:9" : "1:1";
}

/**
 * Composes a text and an image provider into the app-facing `AIProvider`.
 *
 * Each layer falls back independently: a dead image API still yields real copy
 * on a gradient poster, and a dead text API still yields a usable draft. Every
 * degradation is recorded in `provider` so the UI can say so rather than
 * passing simulated output off as live AI.
 */
export function composeProvider(
  text: TextProvider,
  image: ImageProvider,
  opts: { textId?: TextProviderId; imageId?: ImageProviderId } = {}
): AIProvider {
  return {
    async generatePost(req: GenerateRequest): Promise<GeneratedDraft> {
      const format = req.format ?? "image_text";
      const trace: ProviderTrace = {
        text: opts.textId ?? "mock",
        image: "none",
      };

      let draft: TextDraft;
      try {
        draft = await text.generateText(req);
      } catch (err) {
        console.error("[ai] text generation failed, falling back to mock:", err);
        draft = await mockText.generateText(req);
        trace.text = "mock";
      }

      let imageUrl: string | null = null;
      if (needsImage(format)) {
        trace.image = opts.imageId ?? "mock";
        try {
          const result = await image.generateImage({
            prompt: draft.imagePrompt,
            aspectRatio: aspectFor(format),
          });
          imageUrl = result.imageUrl;
        } catch (err) {
          console.error("[ai] image generation failed, falling back to gradient:", err);
          imageUrl = null;
          trace.image = "mock";
        }
      }

      return {
        text: draft.text,
        hashtags: draft.hashtags,
        visual: {
          gradient: draft.gradient,
          headline: draft.headline,
          motif: draft.motif,
          imageUrl,
        },
        format,
        videoDurationSec: draft.videoDurationSec,
        provider: trace,
      };
    },
  };
}
