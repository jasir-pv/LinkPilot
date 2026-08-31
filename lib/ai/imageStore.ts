import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

/** Where generated images live, relative to the repo root. */
export const PUBLIC_SUBDIR = "generated";

/** Gemini only returns JPEG, so that is what we store. */
export const IMAGE_EXT = "jpg";

function defaultDir(): string {
  return path.join(process.cwd(), "public", PUBLIC_SUBDIR);
}

/**
 * Writes image bytes under `public/generated/` and returns the public path
 * Next serves them from. Images therefore outlive the in-memory post store;
 * orphaned files are acceptable for a prototype and are not collected.
 */
export async function saveGeneratedImage(
  bytes: Buffer,
  opts: { dir?: string } = {}
): Promise<string> {
  const dir = opts.dir ?? defaultDir();
  await fs.mkdir(dir, { recursive: true });
  const filename = `${randomUUID()}.${IMAGE_EXT}`;
  await fs.writeFile(path.join(dir, filename), bytes);
  return `/${PUBLIC_SUBDIR}/${filename}`;
}
