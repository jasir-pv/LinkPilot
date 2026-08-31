import type { ImageProvider, ImageResult, ImageSpec } from "@/lib/ai/imageProvider";
import { saveGeneratedImage } from "@/lib/ai/imageStore";

/** FLUX.1 Schnell — the free-tier image model on Workers AI. */
const MODEL = "@cf/black-forest-labs/flux-1-schnell";
const DEFAULT_TIMEOUT_MS = 90_000;

/**
 * The poster overlays the headline in the DOM, so the image itself must carry
 * no lettering of its own.
 */
const STYLE_SUFFIX =
  "Editorial, modern, professional composition suitable for a LinkedIn post. " +
  "Contains absolutely no text, letters, words, numbers, or logos.";

/** The subset of the Workers AI envelope this provider reads. */
export interface CloudflareRunResponse {
  success?: boolean;
  errors?: { message?: string; code?: number }[];
  result?: { image?: string } | null;
}

/** Injectable seam: takes a model id and request body, returns the envelope. */
export type RunFn = (
  model: string,
  body: Record<string, unknown>
) => Promise<CloudflareRunResponse>;

export type SaveFn = (bytes: Buffer) => Promise<string>;

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`Image generation timed out after ${ms}ms`)),
      ms
    );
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
 * Builds an image provider over any Workers AI `run`-shaped function. Tests
 * pass a fake; production passes a fetch wrapper.
 *
 * Note on `spec.aspectRatio`: FLUX.1 Schnell rejects `width`/`height` outright
 * (HTTP 400) and always returns 1024x1024, so the ratio is deliberately
 * ignored — the 16:9 card crops the square image via the poster's CSS `cover`.
 */
export function createCloudflareImageProvider(
  run: RunFn,
  save: SaveFn = saveGeneratedImage,
  opts: { timeoutMs?: number } = {}
): ImageProvider {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  return {
    async generateImage(spec: ImageSpec): Promise<ImageResult> {
      const payload = await withTimeout(
        run(MODEL, {
          prompt: `${spec.prompt}\n\n${STYLE_SUFFIX}`,
          // 4 steps is Schnell's design point: it is a distilled, few-step model.
          steps: 4,
        }),
        timeoutMs
      );

      if (payload.success === false) {
        const detail = payload.errors?.map((e) => e.message).filter(Boolean).join("; ");
        throw new Error(`Cloudflare Workers AI error: ${detail || "unknown"}`);
      }

      const data = payload.result?.image;
      if (!data) throw new Error("Cloudflare returned no image data");

      const imageUrl = await save(Buffer.from(data, "base64"));
      return { imageUrl };
    },
  };
}

/**
 * Production provider. Reads CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN.
 * Server-only — never import from a client component.
 */
export function cloudflareImageProvider(): ImageProvider {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID ?? "";
  const token = process.env.CLOUDFLARE_API_TOKEN ?? "";

  const run: RunFn = async (model, body) => {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify(body),
      }
    );
    // Workers AI reports model errors inside a 200-shaped envelope as well as
    // via HTTP status, so parse the body either way and let the caller decide.
    const payload = (await res.json().catch(() => ({}))) as CloudflareRunResponse;
    if (!res.ok && payload.success === undefined) {
      throw new Error(`Cloudflare Workers AI HTTP ${res.status}`);
    }
    return payload;
  };

  return createCloudflareImageProvider(run);
}
