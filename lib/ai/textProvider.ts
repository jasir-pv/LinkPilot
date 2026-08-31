import type { GenerateRequest } from "@/lib/types";

/** Copy plus the visual *direction* for a post — everything but the pixels. */
export interface TextDraft {
  /** The caption, newline-separated. */
  text: string;
  hashtags: string[];
  /** Short overlay headline for the poster (≤6 words). */
  headline: string;
  /** Two hex stops for the fallback gradient. */
  gradient: [string, string];
  /** One of: arc | grid | waves | orbit | beam. */
  motif: string;
  /** Prompt handed to the image provider. */
  imagePrompt: string;
  /** Clip length in seconds for the video format; null otherwise. */
  videoDurationSec: number | null;
}

/** Generates post copy and visual direction. Implemented by mock and Claude. */
export interface TextProvider {
  generateText(req: GenerateRequest): Promise<TextDraft>;
}
