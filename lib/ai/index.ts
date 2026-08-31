import type { AIProvider } from "@/lib/ai/provider";
import { composeProvider } from "@/lib/ai/compose";
import { mockText } from "@/lib/ai/mockText";
import { mockImage } from "@/lib/ai/mockImage";

function hasKey(name: string): boolean {
  return (process.env[name] ?? "").trim().length > 0;
}

/**
 * Decides, per layer, whether to call a real API. A layer goes live only when
 * its key is present and no override forces the mock — so an override can
 * disable a layer but never conjure one without credentials.
 */
export function selectLayers(): { textLive: boolean; imageLive: boolean } {
  return {
    textLive: hasKey("ANTHROPIC_API_KEY") && process.env.PBOS_AI_TEXT !== "mock",
    imageLive: hasKey("GEMINI_API_KEY") && process.env.PBOS_AI_IMAGE !== "mock",
  };
}

/**
 * The app-facing provider. Server-only — never import this from a client
 * component; it reads API keys from the environment.
 *
 * Until the live providers land, no layer can actually be live, and reporting
 * "claude" for mock output would be a lie — hence the hardcoded false/false.
 */
export function getProvider(): AIProvider {
  return composeProvider(mockText, mockImage, { textLive: false, imageLive: false });
}
