import { GoogleGenAI } from "@google/genai";
import type { ImageProvider, ImageResult, ImageSpec } from "@/lib/ai/imageProvider";
import { saveGeneratedImage } from "@/lib/ai/imageStore";

const MODEL = "gemini-3.1-flash-image";
const DEFAULT_TIMEOUT_MS = 90_000;

/**
 * The poster overlays the headline in the DOM, and this model renders text well
 * enough to otherwise produce two competing headlines on one card.
 */
const STYLE_SUFFIX =
  "Editorial, modern, professional composition suitable for a LinkedIn post. " +
  "Contains absolutely no text, letters, words, numbers, or logos.";

/** The subset of the interaction response this provider reads. */
export interface GeminiInteraction {
  output_image?: { data?: string } | null;
}

export type CreateInteractionFn = (
  params: Record<string, unknown>
) => Promise<GeminiInteraction>;

export type SaveFn = (bytes: Buffer) => Promise<string>;

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Image generation timed out after ${ms}ms`)), ms);
    work.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}

/**
 * Builds an image provider over any `interactions.create`-shaped function.
 * Tests pass a fake; production passes the real SDK method.
 */
export function createGeminiImageProvider(
  create: CreateInteractionFn,
  save: SaveFn = saveGeneratedImage,
  opts: { timeoutMs?: number } = {}
): ImageProvider {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  return {
    async generateImage(spec: ImageSpec): Promise<ImageResult> {
      const interaction = await withTimeout(
        create({
          model: MODEL,
          input: `${spec.prompt}\n\n${STYLE_SUFFIX}`,
          response_format: {
            type: "image",
            // The API rejects image/png outright: image/jpeg is the only
            // supported mime type for image output.
            mime_type: "image/jpeg",
            aspect_ratio: spec.aspectRatio,
            // 1K, not 2K/4K: this renders in a card a few hundred pixels wide,
            // and image size is the main cost dial.
            image_size: "1K",
          },
        }),
        timeoutMs
      );

      const data = interaction.output_image?.data;
      if (!data) throw new Error("Gemini returned no image data");

      const imageUrl = await save(Buffer.from(data, "base64"));
      return { imageUrl };
    },
  };
}

/**
 * Production provider. Reads GEMINI_API_KEY from the environment.
 * Server-only — never import from a client component.
 */
export function geminiImageProvider(): ImageProvider {
  const ai = new GoogleGenAI({});
  return createGeminiImageProvider(
    (params) => ai.interactions.create(params as never) as Promise<GeminiInteraction>
  );
}
