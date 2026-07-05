"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import type { BrandBrain, GeneratedDraft, PostSource } from "@/lib/types";
import { Card, Button, Spinner, Chip, SectionTitle } from "@/components/ui";
import { Poster } from "@/components/Poster";
import { PageHeader } from "@/components/PageHeader";
import {
  Type,
  Mic,
  ImageIcon,
  FileText,
  Sparkles,
  RefreshCw,
  Save,
  CalendarClock,
  Square,
} from "lucide-react";

const SOURCES: { key: PostSource; label: string; icon: typeof Type }[] = [
  { key: "text", label: "Text", icon: Type },
  { key: "voice", label: "Voice", icon: Mic },
  { key: "image", label: "Image", icon: ImageIcon },
  { key: "document", label: "Doc", icon: FileText },
];

const VOICE_SAMPLE =
  "Just wrapped a call with a founder who's drowning in content busywork. Made me think — the real unlock isn't posting more, it's capturing ideas the moment they happen and letting an agent shape them.";

const REWRITES = [
  "Make it shorter",
  "More data-driven",
  "Add a bold hook",
  "More casual",
  "Add a story",
];

export default function StudioPage() {
  const router = useRouter();
  const [brain, setBrain] = useState<BrandBrain | null>(null);
  const [source, setSource] = useState<PostSource>("text");
  const [idea, setIdea] = useState("");
  const [imageName, setImageName] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [draft, setDraft] = useState<GeneratedDraft | null>(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState<"draft" | "schedule" | null>(null);
  const recTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    api.getBrandBrain().then(setBrain);
    return () => {
      if (recTimer.current) clearTimeout(recTimer.current);
    };
  }, []);

  function toggleRecording() {
    if (recording) {
      setRecording(false);
      if (recTimer.current) clearTimeout(recTimer.current);
      return;
    }
    setRecording(true);
    setSource("voice");
    // Simulate transcription completing after a moment.
    recTimer.current = setTimeout(() => {
      setIdea(VOICE_SAMPLE);
      setRecording(false);
    }, 1600);
  }

  async function generate(rewrite?: string) {
    if (!brain || !idea.trim()) return;
    setGenerating(true);
    try {
      const result = await api.generate({
        source,
        rawInput: idea,
        rewrite,
        tone: brain.tone,
      });
      setDraft(result);
    } finally {
      setGenerating(false);
    }
  }

  async function save(mode: "draft" | "schedule") {
    if (!draft) return;
    setSaving(mode);
    try {
      const scheduledAt =
        mode === "schedule"
          ? new Date(Date.now() + 86400000).toISOString()
          : null;
      await api.createPost({
        source,
        rawInput: idea,
        text: draft.text,
        hashtags: draft.hashtags,
        visual: draft.visual,
        status: mode === "schedule" ? "scheduled" : "draft",
        scheduledAt,
      });
      router.push(mode === "schedule" ? "/schedule" : "/");
    } finally {
      setSaving(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Content Studio"
        subtitle="Capture a raw idea — your brand agent turns it into a post."
      />

      {/* Capture */}
      <Card className="space-y-4 p-5">
        <div className="flex gap-2">
          {SOURCES.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setSource(key)}
              className={
                "flex flex-1 flex-col items-center gap-1 rounded-xl border py-2.5 text-xs font-medium transition " +
                (source === key
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-border text-muted hover:border-accent/40")
              }
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </div>

        {source === "image" && (
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border py-6 text-sm text-muted hover:border-accent/50">
            <ImageIcon size={22} className="mb-1" />
            {imageName ? `Attached: ${imageName}` : "Tap to attach a photo"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setImageName(f.name);
                  if (!idea) setIdea(`Photo: ${f.name}. `);
                }
              }}
            />
          </label>
        )}

        <div className="relative">
          <textarea
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            placeholder={
              source === "voice"
                ? "Tap the mic and speak your idea…"
                : "What's on your mind? A rough thought is enough."
            }
            rows={4}
            className="w-full resize-none rounded-xl border border-border bg-bg p-3 text-sm outline-none focus:border-accent"
          />
          <button
            onClick={toggleRecording}
            className={
              "absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full transition " +
              (recording ? "bg-danger text-white animate-pulse" : "bg-accent-soft text-accent")
            }
            aria-label="Record voice note"
          >
            {recording ? <Square size={16} /> : <Mic size={16} />}
          </button>
        </div>

        <Button onClick={() => generate()} disabled={!idea.trim() || generating} className="w-full">
          {generating ? <Spinner /> : <Sparkles size={16} />}
          {generating ? "Generating…" : "Generate with my agent"}
        </Button>
      </Card>

      {/* Draft */}
      {draft && (
        <div className="space-y-4">
          <SectionTitle title="Draft" />
          <Card className="overflow-hidden">
            <Poster visual={draft.visual} compact className="rounded-none" />
            <div className="space-y-3 p-4">
              <textarea
                value={draft.text}
                onChange={(e) => setDraft({ ...draft, text: e.target.value })}
                rows={9}
                className="w-full resize-none rounded-xl border border-border bg-bg p-3 text-sm leading-relaxed outline-none focus:border-accent"
              />
              <div className="flex flex-wrap gap-1.5">
                {draft.hashtags.map((h) => (
                  <span key={h} className="text-sm font-medium text-accent">
                    {h}
                  </span>
                ))}
              </div>
            </div>
          </Card>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
              Rewrite
            </p>
            <div className="flex flex-wrap gap-2">
              {REWRITES.map((r) => (
                <button key={r} onClick={() => generate(r)} disabled={generating}>
                  <Chip className="hover:opacity-80">
                    <RefreshCw size={12} /> {r}
                  </Chip>
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={() => save("draft")} disabled={saving !== null}>
              {saving === "draft" ? <Spinner /> : <Save size={16} />} Save draft
            </Button>
            <Button className="flex-1" onClick={() => save("schedule")} disabled={saving !== null}>
              {saving === "schedule" ? <Spinner /> : <CalendarClock size={16} />} Schedule
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
