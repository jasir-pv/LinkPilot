import { describe, it, expect, vi } from "vitest";
import { createGeminiImageProvider } from "@/lib/ai/geminiImage";

const jpegBase64 = Buffer.from("fake-jpeg").toString("base64");
const okInteraction = { output_image: { data: jpegBase64 } };

const save = async () => "/generated/test.png";

describe("createGeminiImageProvider — request shape", () => {
  it("sends the pinned model, jpeg output, 1K size, and the requested aspect ratio", async () => {
    const create = vi.fn(async (_p: Record<string, unknown>) => okInteraction);
    await createGeminiImageProvider(create, save).generateImage({
      prompt: "an abstract scene",
      aspectRatio: "16:9",
    });

    const params = create.mock.calls[0][0] as Record<string, any>;
    expect(params.model).toBe("gemini-3.1-flash-image");
    // image/png is rejected by the API; jpeg is the only supported type.
    expect(params.response_format.mime_type).toBe("image/jpeg");
    expect(params.response_format.image_size).toBe("1K");
    expect(params.response_format.aspect_ratio).toBe("16:9");
  });

  it("appends the no-text instruction, since the headline is overlaid in the DOM", async () => {
    const create = vi.fn(async (_p: Record<string, unknown>) => okInteraction);
    await createGeminiImageProvider(create, save).generateImage({
      prompt: "an abstract scene",
      aspectRatio: "1:1",
    });
    const input = (create.mock.calls[0][0] as Record<string, any>).input as string;
    expect(input).toContain("an abstract scene");
    expect(input).toMatch(/no text/i);
  });
});

describe("createGeminiImageProvider — response handling", () => {
  it("decodes the base64 image and returns the saved url", async () => {
    let received: Buffer | null = null;
    const spySave = async (bytes: Buffer) => {
      received = bytes;
      return "/generated/saved.png";
    };
    const r = await createGeminiImageProvider(async () => okInteraction, spySave).generateImage({
      prompt: "x",
      aspectRatio: "1:1",
    });
    expect(r.imageUrl).toBe("/generated/saved.png");
    expect(received).not.toBeNull();
    expect((received as unknown as Buffer).toString()).toBe("fake-jpeg");
  });

  it("throws when the response carries no image, so the composer falls back", async () => {
    const create = async () => ({});
    await expect(
      createGeminiImageProvider(create, save).generateImage({ prompt: "x", aspectRatio: "1:1" })
    ).rejects.toThrow(/no image/i);
  });

  it("propagates transport errors", async () => {
    const create = async () => {
      throw new Error("quota exceeded");
    };
    await expect(
      createGeminiImageProvider(create, save).generateImage({ prompt: "x", aspectRatio: "1:1" })
    ).rejects.toThrow("quota exceeded");
  });

  it("times out rather than hanging the request", async () => {
    const create = () => new Promise<never>(() => {});
    const provider = createGeminiImageProvider(create, save, { timeoutMs: 20 });
    await expect(
      provider.generateImage({ prompt: "x", aspectRatio: "1:1" })
    ).rejects.toThrow(/timed out/i);
  });
});
