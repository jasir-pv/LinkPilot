"use client";

import type { VisualSpec } from "@/lib/types";

/**
 * Renders a generated "visual" as a CSS poster — the prototype's stand-in for
 * an AI-generated image. The motif changes the decorative overlay.
 */
export function Poster({
  visual,
  className,
  compact = false,
}: {
  visual: VisualSpec;
  className?: string;
  compact?: boolean;
}) {
  const [from, to] = visual.gradient;
  return (
    <div
      className={
        "relative overflow-hidden rounded-xl " +
        (compact ? "aspect-[16/9]" : "aspect-square") +
        (className ? " " + className : "")
      }
      style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
    >
      <Motif motif={visual.motif} />
      <div className="absolute inset-0 flex flex-col justify-end p-4">
        <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/70">
          PBOS · Generated
        </div>
        <div
          className={
            "mt-1 font-extrabold leading-tight text-white drop-shadow " +
            (compact ? "text-lg" : "text-2xl")
          }
        >
          {visual.headline}
        </div>
      </div>
    </div>
  );
}

function Motif({ motif }: { motif: string }) {
  const common = "absolute inset-0 opacity-30 text-white";
  switch (motif) {
    case "grid":
      return (
        <svg className={common} preserveAspectRatio="none">
          <defs>
            <pattern id="g" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M24 0H0V24" fill="none" stroke="white" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#g)" />
        </svg>
      );
    case "waves":
      return (
        <svg className={common} viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d="M0 60 Q25 40 50 60 T100 60 V100 H0Z" fill="white" opacity="0.4" />
          <path d="M0 75 Q25 55 50 75 T100 75 V100 H0Z" fill="white" opacity="0.3" />
        </svg>
      );
    case "orbit":
      return (
        <svg className={common} viewBox="0 0 100 100">
          <circle cx="70" cy="30" r="40" fill="none" stroke="white" strokeWidth="1.5" />
          <circle cx="70" cy="30" r="24" fill="none" stroke="white" strokeWidth="1.5" />
          <circle cx="94" cy="30" r="4" fill="white" />
        </svg>
      );
    case "beam":
      return (
        <svg className={common} viewBox="0 0 100 100" preserveAspectRatio="none">
          <polygon points="0,0 40,0 10,100 0,100" fill="white" opacity="0.25" />
          <polygon points="55,0 80,0 45,100 25,100" fill="white" opacity="0.2" />
        </svg>
      );
    default: // arc
      return (
        <svg className={common} viewBox="0 0 100 100">
          <circle cx="20" cy="90" r="70" fill="none" stroke="white" strokeWidth="2" />
          <circle cx="20" cy="90" r="45" fill="none" stroke="white" strokeWidth="2" />
        </svg>
      );
  }
}
