import type { AIProvider } from "@/lib/ai/provider";
import type { TextProvider } from "@/lib/ai/textProvider";
import type { ImageProvider } from "@/lib/ai/imageProvider";
import { composeProvider } from "@/lib/ai/compose";
import { mockText } from "@/lib/ai/mockText";
import { mockImage } from "@/lib/ai/mockImage";
import { claudeTextProvider } from "@/lib/ai/claudeText";
import { geminiTextProvider } from "@/lib/ai/geminiText";
import { geminiImageProvider } from "@/lib/ai/geminiImage";
import { cloudflareImageProvider } from "@/lib/ai/cloudflareImage";
import type { AIAvailability, ImageProviderId, TextProviderId } from "@/lib/types";

function hasKey(name: string): boolean {
  return (process.env[name] ?? "").trim().length > 0;
}

/**
 * Which providers have credentials on this server. Booleans only — the UI uses
 * this to disable options it cannot actually run, and keys never leave here.
 */
export function aiAvailability(): AIAvailability {
  return {
    claude: hasKey("ANTHROPIC_API_KEY"),
    gemini: hasKey("GEMINI_API_KEY"),
    // Either value alone cannot form a request, so both are required.
    cloudflare: hasKey("CLOUDFLARE_ACCOUNT_ID") && hasKey("CLOUDFLARE_API_TOKEN"),
  };
}

/** Preference order used when the user has expressed no choice. */
const TEXT_ORDER: Exclude<TextProviderId, "mock">[] = ["claude", "gemini"];
const IMAGE_ORDER: Exclude<ImageProviderId, "mock">[] = ["cloudflare", "gemini"];

function envChoice<T extends string>(name: string, allowed: readonly T[]): T | undefined {
  const v = (process.env[name] ?? "").trim();
  return (allowed as readonly string[]).includes(v) ? (v as T) : undefined;
}

/**
 * Decides which backend actually runs each layer.
 *
 * Precedence: the user's saved setting, then the PBOS_AI_* env default, then
 * the first provider with a key. A provider chosen without its key resolves to
 * mock rather than silently substituting a different vendor — surprising the
 * user with output from an engine they did not pick would be worse than
 * falling back honestly.
 */
export function resolveLayers(prefs: {
  text?: TextProviderId;
  image?: ImageProviderId;
}): { text: TextProviderId; image: ImageProviderId } {
  const avail = aiAvailability();

  const wantText = prefs.text ?? envChoice("PBOS_AI_TEXT", ["claude", "gemini", "mock"] as const);
  const wantImage =
    prefs.image ?? envChoice("PBOS_AI_IMAGE", ["cloudflare", "gemini", "mock"] as const);

  const text: TextProviderId = wantText
    ? wantText !== "mock" && avail[wantText]
      ? wantText
      : "mock"
    : (TEXT_ORDER.find((id) => avail[id]) ?? "mock");

  const image: ImageProviderId = wantImage
    ? wantImage !== "mock" && avail[wantImage]
      ? wantImage
      : "mock"
    : (IMAGE_ORDER.find((id) => avail[id]) ?? "mock");

  return { text, image };
}

function textProviderFor(id: TextProviderId): TextProvider {
  if (id === "claude") return claudeTextProvider();
  if (id === "gemini") return geminiTextProvider();
  return mockText;
}

function imageProviderFor(id: ImageProviderId): ImageProvider {
  if (id === "cloudflare") return cloudflareImageProvider();
  if (id === "gemini") return geminiImageProvider();
  return mockImage;
}

/**
 * The app-facing provider. Server-only — never import this from a client
 * component; it reads API keys from the environment.
 */
export function getProvider(
  prefs: { text?: TextProviderId; image?: ImageProviderId } = {}
): AIProvider {
  const { text, image } = resolveLayers(prefs);
  return composeProvider(textProviderFor(text), imageProviderFor(image), {
    textId: text,
    imageId: image,
  });
}
