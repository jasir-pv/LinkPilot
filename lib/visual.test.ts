import { describe, it, expect } from "vitest";
import { posterBackground } from "@/lib/visual";
import type { VisualSpec } from "@/lib/types";

const base: VisualSpec = {
  gradient: ["#6d4aff", "#a855f7"],
  headline: "Consistency Compounds",
  motif: "arc",
};

describe("posterBackground", () => {
  it("returns the gradient when there is no image", () => {
    expect(posterBackground(base)).toBe("linear-gradient(135deg, #6d4aff, #a855f7)");
  });

  it("returns the gradient when imageUrl is explicitly null", () => {
    expect(posterBackground({ ...base, imageUrl: null })).toBe(
      "linear-gradient(135deg, #6d4aff, #a855f7)"
    );
  });

  it("layers the image over the gradient when present", () => {
    const css = posterBackground({ ...base, imageUrl: "/generated/abc.png" });
    expect(css).toContain('url("/generated/abc.png")');
    expect(css).toContain("center/cover no-repeat");
    // gradient is retained underneath so a slow-loading image never flashes white
    expect(css).toContain("linear-gradient(135deg, #6d4aff, #a855f7)");
  });

  it("escapes double quotes in the url to prevent breaking out of the css value", () => {
    const css = posterBackground({ ...base, imageUrl: '/generated/a"b.png' });
    expect(css).toContain('a%22b.png');
  });
});
