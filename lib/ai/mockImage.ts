import type { ImageProvider, ImageResult } from "@/lib/ai/imageProvider";

/**
 * Simulated image provider. Produces no image at all — the null url makes
 * `Poster` fall back to its CSS gradient, which is the prototype's original look.
 */
export const mockImage: ImageProvider = {
  async generateImage(): Promise<ImageResult> {
    return { imageUrl: null };
  },
};
