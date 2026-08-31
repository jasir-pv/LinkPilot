import { describe, it, expect, vi } from "vitest";
import { createCloudflareImageProvider } from "@/lib/ai/cloudflareImage";

const jpegBase64 = Buffer.from("fake-jpeg").toString("base64");
const ok = { success: true, result: { image: jpegBase64 } };
const save = async () => "/generated/test.jpg";

describe("createCloudflareImageProvider — request shape", () => {
  it("calls FLUX.1 Schnell with the prompt and no width/height", async () => {
    const run = vi.fn(async (_m: string, _b: Record<string, unknown>) => ok);
    await createCloudflareImageProvider(run, save).generateImage({
      prompt: "an abstract scene",
      aspectRatio: "1:1",
    });

    const [model, body] = run.mock.calls[0];
    expect(model).toBe("@cf/black-forest-labs/flux-1-schnell");
    expect(body.prompt).toContain("an abstract scene");
    // The model rejects these outright with a 400.
    expect(body).not.toHaveProperty("width");
    expect(body).not.toHaveProperty("height");
  });

  it("appends the no-text instruction, since the headline is overlaid in the DOM", async () => {
    const run = vi.fn(async (_m: string, _b: Record<string, unknown>) => ok);
    await createCloudflareImageProvider(run, save).generateImage({
      prompt: "a scene",
      aspectRatio: "1:1",
    });
    expect(String(run.mock.calls[0][1].prompt)).toMatch(/no text/i);
  });

  it("ignores aspectRatio, because the model only ever returns 1024x1024", async () => {
    const run = vi.fn(async (_m: string, _b: Record<string, unknown>) => ok);
    const p = createCloudflareImageProvider(run, save);
    await p.generateImage({ prompt: "x", aspectRatio: "1:1" });
    await p.generateImage({ prompt: "x", aspectRatio: "16:9" });
    // Identical bodies: the 16:9 card crops the square image via CSS cover.
    expect(run.mock.calls[0][1]).toEqual(run.mock.calls[1][1]);
  });
});

describe("createCloudflareImageProvider — response handling", () => {
  it("decodes the base64 image and returns the saved url", async () => {
    let received: Buffer | null = null;
    const spySave = async (bytes: Buffer) => {
      received = bytes;
      return "/generated/saved.jpg";
    };
    const r = await createCloudflareImageProvider(async () => ok, spySave).generateImage({
      prompt: "x",
      aspectRatio: "1:1",
    });
    expect(r.imageUrl).toBe("/generated/saved.jpg");
    expect((received as unknown as Buffer).toString()).toBe("fake-jpeg");
  });

  it("throws the API's own error message when success is false", async () => {
    const run = async () => ({
      success: false,
      errors: [{ message: "AiError: Bad input", code: 5006 }],
    });
    await expect(
      createCloudflareImageProvider(run, save).generateImage({ prompt: "x", aspectRatio: "1:1" })
    ).rejects.toThrow(/Bad input/);
  });

  it("throws when the payload carries no image", async () => {
    const run = async () => ({ success: true, result: {} });
    await expect(
      createCloudflareImageProvider(run, save).generateImage({ prompt: "x", aspectRatio: "1:1" })
    ).rejects.toThrow(/no image/i);
  });

  it("times out rather than hanging the request", async () => {
    const run = () => new Promise<never>(() => {});
    await expect(
      createCloudflareImageProvider(run, save, { timeoutMs: 20 }).generateImage({
        prompt: "x",
        aspectRatio: "1:1",
      })
    ).rejects.toThrow(/timed out/i);
  });
});
