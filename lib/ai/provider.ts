import type { GenerateRequest, GeneratedDraft } from "@/lib/types";

/**
 * Abstraction over the content-generation backend. The prototype ships a
 * simulated implementation; a real LLM provider can implement this interface
 * without any changes to the API routes or UI.
 */
export interface AIProvider {
  generatePost(req: GenerateRequest): Promise<GeneratedDraft>;
}
