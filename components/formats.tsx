"use client";

import { Type, Image as ImageIcon, Images, Film } from "lucide-react";
import type { PostFormat } from "@/lib/types";
import { cn } from "@/lib/utils";

export const FORMATS: {
  key: PostFormat;
  label: string;
  short: string;
  icon: typeof Type;
  hint: string;
}[] = [
  { key: "image_text", label: "Post with Image", short: "Image", icon: ImageIcon, hint: "Caption + generated visual" },
  { key: "text", label: "Text-Only Post", short: "Text", icon: Type, hint: "Just words, no visual" },
  { key: "image", label: "Image-Only Post", short: "Image only", icon: Images, hint: "Visual with a short overlay" },
  { key: "video", label: "Post with Video", short: "Video", icon: Film, hint: "Caption + short video clip" },
];

export function formatMeta(key: PostFormat) {
  return FORMATS.find((f) => f.key === key) ?? FORMATS[0];
}

/** Segmented control for choosing a post format. */
export function FormatPicker({
  value,
  onChange,
}: {
  value: PostFormat;
  onChange: (f: PostFormat) => void;
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
        Format
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {FORMATS.map(({ key, label, icon: Icon, hint }) => {
          const active = value === key;
          return (
            <button
              key={key}
              onClick={() => onChange(key)}
              title={hint}
              className={cn(
                "flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition",
                active
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-border text-muted hover:border-accent/40"
              )}
            >
              <Icon size={18} />
              <span className="text-xs font-semibold leading-tight text-fg">{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Small inline badge showing a post's format. */
export function FormatBadge({ format }: { format: PostFormat }) {
  const { short, icon: Icon } = formatMeta(format);
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted">
      <Icon size={12} /> {short}
    </span>
  );
}
