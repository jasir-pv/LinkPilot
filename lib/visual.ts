import type { VisualSpec } from "@/lib/types";

/**
 * CSS `background` value for a poster. When the visual carries a generated
 * image we layer it over the gradient, so a slow-loading image never flashes
 * white and a broken one degrades to the original poster look.
 */
export function posterBackground(visual: VisualSpec): string {
  const [from, to] = visual.gradient;
  const gradient = `linear-gradient(135deg, ${from}, ${to})`;
  if (!visual.imageUrl) return gradient;
  const safeUrl = visual.imageUrl.replace(/"/g, "%22");
  return `url("${safeUrl}") center/cover no-repeat, ${gradient}`;
}
