"use client";

import { Play } from "lucide-react";
import type { VisualSpec } from "@/lib/types";
import { posterBackground } from "@/lib/visual";

function fmtDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Renders a generated "visual" as a CSS poster — the prototype's stand-in for
 * an AI-generated image. With `video`, it renders as a simulated video clip
 * (play button + duration badge). The motif changes the decorative overlay.
 */
export function Poster({
  visual,
  className,
  compact = false,
  video = false,
  durationSec = null,
}: {
  visual: VisualSpec;
  className?: string;
  compact?: boolean;
  video?: boolean;
  durationSec?: number | null;
}) {
  return (
    <div
      className={
        "relative overflow-hidden rounded-xl " +
        (compact ? "aspect-[16/9]" : "aspect-square") +
        (className ? " " + className : "")
      }
      style={{ background: posterBackground(visual) }}
    >
      {!visual.imageUrl && <Motif motif={visual.motif} />}

      {video && (
        <>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/25 backdrop-blur-sm ring-1 ring-white/40">
              <Play size={24} className="translate-x-0.5 fill-white text-white" />
            </div>
          </div>
          {durationSec != null && (
            <div className="absolute right-2 top-2 rounded-md bg-black/45 px-1.5 py-0.5 text-[10px] font-semibold text-white">
              {fmtDuration(durationSec)}
            </div>
          )}
        </>
      )}

      <div
        className={
          "absolute inset-0 flex flex-col justify-end p-4" +
          (visual.imageUrl ? " bg-gradient-to-t from-black/60 to-transparent" : "")
        }
      >
        <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/70">
          PBOS · {video ? "Video" : "Generated"}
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
