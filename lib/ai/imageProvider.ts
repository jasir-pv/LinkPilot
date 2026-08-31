/** What the image provider needs in order to draw. */
export interface ImageSpec {
  prompt: string;
  /** "1:1" for square posters, "16:9" for video poster frames. */
  aspectRatio: "1:1" | "16:9";
}

export interface ImageResult {
  /** Public path such as "/generated/<uuid>.png", or null when no image exists. */
  imageUrl: string | null;
}

/** Generates a post visual. Implemented by mock and Gemini. */
export interface ImageProvider {
  generateImage(spec: ImageSpec): Promise<ImageResult>;
}
