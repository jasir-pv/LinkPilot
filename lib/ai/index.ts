import type { AIProvider } from "@/lib/ai/provider";
import { composeProvider } from "@/lib/ai/compose";
import { mockText } from "@/lib/ai/mockText";
import { mockImage } from "@/lib/ai/mockImage";
import { claudeTextProvider } from "@/lib/ai/claudeText";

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
 */
export function getProvider(): AIProvider {
  const { textLive } = selectLayers();
  const text = textLive ? claudeTextProvider() : mockText;
  // The live image provider lands in the next task.
  return composeProvider(text, mockImage, { textLive, imageLive: false });
}
