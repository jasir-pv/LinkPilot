import { describe, it, expect, afterEach } from "vitest";
import { saveGeneratedImage } from "@/lib/ai/imageStore";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const dirs: string[] = [];

async function tmpDir(): Promise<string> {
  const d = await fs.mkdtemp(path.join(os.tmpdir(), "pbos-img-"));
  dirs.push(d);
  return d;
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((d) => fs.rm(d, { recursive: true, force: true })));
});

describe("saveGeneratedImage", () => {
  it("writes the bytes and returns a public path", async () => {
    const dir = await tmpDir();
    const bytes = Buffer.from("fake-png-bytes");
    const url = await saveGeneratedImage(bytes, { dir });

    expect(url).toMatch(/^\/generated\/[0-9a-f-]{36}\.png$/);
    const written = await fs.readFile(path.join(dir, path.basename(url)));
    expect(written.equals(bytes)).toBe(true);
  });

  it("creates the directory when it does not exist yet", async () => {
    const parent = await tmpDir();
    const dir = path.join(parent, "nested", "generated");
    const url = await saveGeneratedImage(Buffer.from("x"), { dir });
    await expect(fs.stat(path.join(dir, path.basename(url)))).resolves.toBeDefined();
  });

  it("gives every image a distinct name", async () => {
    const dir = await tmpDir();
    const a = await saveGeneratedImage(Buffer.from("a"), { dir });
    const b = await saveGeneratedImage(Buffer.from("b"), { dir });
    expect(a).not.toBe(b);
  });
});
