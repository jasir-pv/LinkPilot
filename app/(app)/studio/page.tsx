"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import type {
  BrandBrain,
  GeneratedDraft,
  Occasion,
  OccasionCategory,
  PostFormat,
  PostSource,
} from "@/lib/types";
import { Card, Button, Spinner, Chip, SectionTitle } from "@/components/ui";
import { Poster } from "@/components/Poster";
import { PageHeader } from "@/components/PageHeader";
import { FormatPicker } from "@/components/formats";
import { daysUntil } from "@/lib/utils";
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
  PenLine,
  CalendarHeart,
  ArrowLeft,
  Layers,
} from "lucide-react";

const SOURCES: { key: PostSource; label: string; icon: typeof Type }[] = [
  { key: "text", label: "Text", icon: Type },
  { key: "voice", label: "Voice", icon: Mic },
  { key: "image", label: "Image", icon: ImageIcon },
  { key: "document", label: "Doc", icon: FileText },
];

const VOICE_SAMPLE =
  "Just wrapped a call with a founder who's drowning in content busywork. Made me think — the real unlock isn't posting more, it's capturing ideas the moment they happen and letting an agent shape them.";

const REWRITES = ["Make it shorter", "More data-driven", "Add a bold hook", "More casual", "Add a story"];

const CATEGORIES: { key: OccasionCategory | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "national", label: "National" },
  { key: "festival", label: "Festival" },
  { key: "industry", label: "Industry" },
  { key: "awareness", label: "Awareness" },
];

export default function StudioPage() {
  const router = useRouter();
  const [brain, setBrain] = useState<BrandBrain | null>(null);
  const [mode, setMode] = useState<"compose" | "foryou">("compose");
  const [format, setFormat] = useState<PostFormat>("image_text");

  // Compose state
  const [source, setSource] = useState<PostSource>("text");
  const [idea, setIdea] = useState("");
  const [imageName, setImageName] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const recTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // For You state
  const [occasions, setOccasions] = useState<Occasion[]>([]);
  const [category, setCategory] = useState<OccasionCategory | "all">("all");
  const [activeOccasion, setActiveOccasion] = useState<Occasion | null>(null);

  // Draft state (shared)
  const [draft, setDraft] = useState<GeneratedDraft | null>(null);
  const [draftOccasion, setDraftOccasion] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState<"draft" | "schedule" | null>(null);
  const [batching, setBatching] = useState(false);

  useEffect(() => {
    Promise.all([api.getBrandBrain(), api.getOccasions()]).then(([b, occ]) => {
      setBrain(b);
      setOccasions(occ);
      // Deep-link: /studio?occasion=<id> focuses and auto-generates that occasion.
      const id = new URLSearchParams(window.location.search).get("occasion");
      const match = id ? occ.find((o) => o.id === id) : null;
      if (match) {
        setMode("foryou");
        setActiveOccasion(match);
        setGenerating(true);
        api
          .generate({
            source: "text",
            rawInput: "",
            tone: b.tone,
            format: "image_text",
            occasion: { name: match.name, blurb: match.blurb },
          })
          .then((result) => {
            setDraft(result);
            setDraftOccasion(match.name);
          })
          .finally(() => setGenerating(false));
      }
    });
    return () => {
      if (recTimer.current) clearTimeout(recTimer.current);
    };
  }, []);

  function switchMode(next: "compose" | "foryou") {
    setMode(next);
    setDraft(null);
    setDraftOccasion(null);
    setActiveOccasion(null);
  }

  function backToOccasions() {
    setDraft(null);
    setDraftOccasion(null);
    setActiveOccasion(null);
  }

  function toggleRecording() {
    if (recording) {
      setRecording(false);
      if (recTimer.current) clearTimeout(recTimer.current);
      return;
    }
    setRecording(true);
    setSource("voice");
    recTimer.current = setTimeout(() => {
      setIdea(VOICE_SAMPLE);
      setRecording(false);
    }, 1600);
  }

  async function generateWith(fmt: PostFormat, occ: Occasion | null, rewrite?: string) {
    if (!brain) return;
    const rawInput = occ ? "" : idea;
    if (!occ && !rawInput.trim()) return;
    if (occ) setActiveOccasion(occ); // focus the occasion immediately
    setGenerating(true);
    try {
      const result = await api.generate({
        source: occ ? "text" : source,
        rawInput,
        rewrite,
        tone: brain.tone,
        format: fmt,
        occasion: occ ? { name: occ.name, blurb: occ.blurb } : null,
      });
      setDraft(result);
      setDraftOccasion(occ?.name ?? null);
    } finally {
      setGenerating(false);
    }
  }

  function changeFormat(fmt: PostFormat) {
    setFormat(fmt);
    // Re-generate live if a draft is already on screen.
    if (draft) generateWith(fmt, activeOccasion);
  }

  async function save(kind: "draft" | "schedule") {
    if (!draft) return;
    setSaving(kind);
    try {
      const scheduledAt = kind === "schedule" ? new Date(Date.now() + 86400000).toISOString() : null;
      await api.createPost({
        source: activeOccasion ? "text" : source,
        rawInput: activeOccasion ? activeOccasion.name : idea,
        text: draft.text,
        hashtags: draft.hashtags,
        visual: draft.visual,
        format: draft.format,
        videoDurationSec: draft.videoDurationSec,
        occasion: draftOccasion,
        status: kind === "schedule" ? "scheduled" : "draft",
        scheduledAt,
      });
      router.push(kind === "schedule" ? "/schedule" : "/");
    } finally {
      setSaving(null);
    }
  }

  async function batchGenerate() {
    setBatching(true);
    try {
      const res = await api.batchGenerateOccasions(3, format);
      router.push(`/schedule?created=${res.count}`);
    } finally {
      setBatching(false);
    }
  }

  const visibleOccasions = occasions.filter(
    (o) => category === "all" || o.category === category
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Content Studio"
        subtitle="Write from scratch, or let PBOS suggest posts for what's coming up."
      />

      {/* Mode toggle */}
      <div className="flex gap-2 rounded-2xl border border-border bg-surface p-1">
        <ModeTab active={mode === "compose"} onClick={() => switchMode("compose")} icon={<PenLine size={16} />} label="Compose" />
        <ModeTab active={mode === "foryou"} onClick={() => switchMode("foryou")} icon={<CalendarHeart size={16} />} label="For You" />
      </div>

      {/* COMPOSE MODE */}
      {mode === "compose" && (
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
              placeholder={source === "voice" ? "Tap the mic and speak your idea…" : "What's on your mind? A rough thought is enough."}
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

          <FormatPicker value={format} onChange={changeFormat} />

          <Button onClick={() => generateWith(format, null)} disabled={!idea.trim() || generating} className="w-full">
            {generating ? <Spinner /> : <Sparkles size={16} />}
            {generating ? "Generating…" : "Generate with my agent"}
          </Button>
        </Card>
      )}

      {/* FOR YOU MODE — occasion list (hidden once one is selected) */}
      {mode === "foryou" && !activeOccasion && (
        <div className="space-y-4">
          <Card className="space-y-4 p-5">
            <FormatPicker value={format} onChange={changeFormat} />
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <button key={c.key} onClick={() => setCategory(c.key)}>
                  <Chip className={category === c.key ? "" : "bg-bg text-muted"}>{c.label}</Chip>
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl bg-accent-soft/60 p-3">
              <div className="text-sm">
                <div className="font-semibold text-accent">Auto-fill your queue</div>
                <div className="text-xs text-muted">Draft posts for the next 3 occasions at once.</div>
              </div>
              <Button size="sm" onClick={batchGenerate} disabled={batching}>
                {batching ? <Spinner /> : <Layers size={15} />} Generate 3
              </Button>
            </div>
          </Card>

          <div className="space-y-3">
            {visibleOccasions.map((o) => (
              <Card key={o.id} className="p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <CalendarHeart size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{o.name}</span>
                      <span className="text-xs font-medium text-accent">{daysUntil(o.date)}</span>
                    </div>
                    <span className="text-xs capitalize text-muted">{o.category}</span>
                    <p className="mt-1 text-sm text-muted">{o.blurb}</p>
                    <div className="mt-3">
                      <Button size="sm" onClick={() => generateWith(format, o)} disabled={generating}>
                        <Sparkles size={14} /> Generate
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* FOR YOU MODE — focused occasion (shown once one is selected) */}
      {mode === "foryou" && activeOccasion && (
        <div className="space-y-4">
          <button
            onClick={backToOccasions}
            className="flex items-center gap-1 text-sm text-muted transition hover:text-fg"
          >
            <ArrowLeft size={16} /> Back to occasions
          </button>
          <Card className="space-y-4 p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <CalendarHeart size={20} />
              </div>
              <div>
                <div className="font-semibold">{activeOccasion.name}</div>
                <div className="text-xs capitalize text-muted">
                  {daysUntil(activeOccasion.date)} · {activeOccasion.category}
                </div>
              </div>
            </div>
            <FormatPicker value={format} onChange={changeFormat} />
          </Card>
          {generating && !draft && (
            <div className="flex justify-center py-8 text-accent">
              <Spinner />
            </div>
          )}
        </div>
      )}

      {/* DRAFT (shared) */}
      {draft && (
        <div className="space-y-4">
          <SectionTitle
            title="Draft"
            action={
              draftOccasion ? (
                <span className="flex items-center gap-1 text-sm text-accent">
                  <CalendarHeart size={14} /> {draftOccasion}
                </span>
              ) : undefined
            }
          />
          <Card className="overflow-hidden">
            {draft.format !== "text" && (
              <Poster
                visual={draft.visual}
                compact
                className="rounded-none"
                video={draft.format === "video"}
                durationSec={draft.videoDurationSec}
              />
            )}
            <div className="space-y-3 p-4">
              <ProviderBadge provider={draft.provider} />
              {draft.format === "image" && (
                <p className="text-xs text-muted">Image-only — this short caption sits on the image.</p>
              )}
              <textarea
                value={draft.text}
                onChange={(e) => setDraft({ ...draft, text: e.target.value })}
                rows={draft.format === "image" ? 3 : draft.format === "video" ? 6 : 9}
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
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Rewrite</p>
            <div className="flex flex-wrap gap-2">
              {REWRITES.map((r) => (
                <button key={r} onClick={() => generateWith(draft.format, activeOccasion, r)} disabled={generating}>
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

function ModeTab({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={
        "flex flex-1 items-center justify-center gap-2 rounded-xl py-2 text-sm font-medium transition " +
        (active ? "bg-accent text-accent-fg" : "text-muted hover:text-fg")
      }
    >
      {icon}
      {label}
    </button>
  );
}

const PROVIDER_NAME: Record<string, string> = {
  claude: "Claude",
  gemini: "Gemini",
  cloudflare: "Cloudflare",
};

function ProviderBadge({ provider }: { provider: GeneratedDraft["provider"] }) {
  const live: string[] = [];
  if (PROVIDER_NAME[provider.text]) live.push(PROVIDER_NAME[provider.text]);
  if (PROVIDER_NAME[provider.image]) live.push(PROVIDER_NAME[provider.image]);

  // Simulated copy is the honest signal to lead with — never present a mock
  // draft as if a real model wrote it.
  if (provider.text === "mock") {
    return (
      <p className="rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-600 dark:text-amber-400">
        Live AI unavailable — showing a simulated draft.
      </p>
    );
  }

  return (
    <p className="text-xs text-muted">
      Generated by {live.join(" + ")}
      {provider.image === "mock" && " · image unavailable, using a gradient poster"}
    </p>
  );
}
