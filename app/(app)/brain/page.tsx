"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type {
  BrandBrain,
  ImageProviderId,
  SettingsResponse,
  TextProviderId,
} from "@/lib/types";
import { Card, Button, Spinner, Chip, Slider, ProgressRing, SectionTitle } from "@/components/ui";
import { PageHeader } from "@/components/PageHeader";
import { Linkedin, Plus, Check, FileText, User, Briefcase, MessageSquare, Building2, Sparkles, ImageIcon } from "lucide-react";

const ASSET_ICON = {
  resume: FileText,
  document: FileText,
  past_post: MessageSquare,
  profile: User,
  company: Building2,
} as const;

export default function BrainPage() {
  const [brain, setBrain] = useState<BrandBrain | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(false);
  const [newTopic, setNewTopic] = useState("");
  const [settings, setSettings] = useState<SettingsResponse | null>(null);

  useEffect(() => {
    api.getBrandBrain().then(setBrain);
    api.getSettings().then(setSettings);
  }, []);

  async function chooseText(id: TextProviderId) {
    setSettings((s) => (s ? { ...s, textProvider: id } : s));
    setSettings(await api.updateSettings({ textProvider: id }));
  }

  async function chooseImage(id: ImageProviderId) {
    setSettings((s) => (s ? { ...s, imageProvider: id } : s));
    setSettings(await api.updateSettings({ imageProvider: id }));
  }

  function patch(p: Partial<BrandBrain>) {
    setBrain((b) => (b ? { ...b, ...p } : b));
    setSavedAt(false);
  }

  async function save() {
    if (!brain) return;
    setSaving(true);
    try {
      const updated = await api.updateBrandBrain({
        name: brain.name,
        headline: brain.headline,
        company: brain.company,
        bio: brain.bio,
        expertiseTopics: brain.expertiseTopics,
        tone: brain.tone,
      });
      setBrain(updated);
      setSavedAt(true);
    } finally {
      setSaving(false);
    }
  }

  function addTopic() {
    const t = newTopic.trim();
    if (!t || !brain) return;
    patch({ expertiseTopics: [...brain.expertiseTopics, t] });
    setNewTopic("");
  }

  if (!brain) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner className="text-accent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Brand Brain"
        subtitle="The knowledge your agent uses to sound like you."
        action={
          <Button size="sm" onClick={save} disabled={saving}>
            {saving ? <Spinner /> : savedAt ? <Check size={15} /> : null}
            {savedAt ? "Saved" : "Save"}
          </Button>
        }
      />

      {/* Confidence + LinkedIn */}
      <Card className="flex items-center gap-4 p-5">
        <ProgressRing value={brain.confidenceScore} label="ready" />
        <div className="flex-1">
          <h2 className="font-semibold">Brand Confidence Score</h2>
          <p className="text-sm text-muted">
            Grows as you add knowledge, topics, and connect accounts.
          </p>
          <div
            className={
              "mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium " +
              (brain.linkedinConnected ? "bg-success/15 text-success" : "bg-muted/15 text-muted")
            }
          >
            <Linkedin size={13} />
            {brain.linkedinConnected ? "LinkedIn connected" : "LinkedIn not connected"}
          </div>
        </div>
      </Card>

      {/* Profile */}
      <Card className="space-y-4 p-5">
        <SectionTitle title="Profile" />
        <Field label="Name" value={brain.name} onChange={(v) => patch({ name: v })} />
        <Field label="Headline" value={brain.headline} onChange={(v) => patch({ headline: v })} />
        <Field label="Company" value={brain.company} onChange={(v) => patch({ company: v })} />
        <div>
          <label className="mb-1 block text-sm font-medium">About / Bio</label>
          <textarea
            value={brain.bio}
            onChange={(e) => patch({ bio: e.target.value })}
            rows={3}
            className="w-full resize-none rounded-xl border border-border bg-bg p-3 text-sm outline-none focus:border-accent"
          />
        </div>
      </Card>

      {/* Expertise */}
      <Card className="space-y-3 p-5">
        <SectionTitle title="Expertise topics" />
        <div className="flex flex-wrap gap-2">
          {brain.expertiseTopics.map((t) => (
            <Chip
              key={t}
              onRemove={() =>
                patch({ expertiseTopics: brain.expertiseTopics.filter((x) => x !== t) })
              }
            >
              {t}
            </Chip>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            value={newTopic}
            onChange={(e) => setNewTopic(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addTopic()}
            placeholder="Add a topic…"
            className="flex-1 rounded-xl border border-border bg-bg px-3 py-2 text-sm outline-none focus:border-accent"
          />
          <Button size="sm" variant="secondary" onClick={addTopic}>
            <Plus size={15} /> Add
          </Button>
        </div>
      </Card>

      {/* Tone */}
      <Card className="space-y-5 p-5">
        <SectionTitle title="Voice & tone" />
        <Slider
          label="Formality"
          value={brain.tone.formality}
          onChange={(v) => patch({ tone: { ...brain.tone, formality: v } })}
          leftLabel="Casual"
          rightLabel="Formal"
        />
        <Slider
          label="Energy"
          value={brain.tone.energy}
          onChange={(v) => patch({ tone: { ...brain.tone, energy: v } })}
          leftLabel="Calm"
          rightLabel="High-energy"
        />
        <Slider
          label="Emoji"
          value={brain.tone.emoji}
          onChange={(v) => patch({ tone: { ...brain.tone, emoji: v } })}
          leftLabel="None"
          rightLabel="Emoji-forward"
        />
      </Card>

      {/* AI engine */}
      {settings && (
        <Card className="space-y-4 p-5">
          <SectionTitle title="AI engine" />
          <p className="-mt-1 text-xs text-muted">
            Choose which service generates your posts. Options without an API key
            configured on the server are unavailable.
          </p>

          <EngineRow
            icon={<Sparkles size={15} />}
            label="Post copy"
            options={[
              { id: "claude", name: "Claude", available: settings.aiAvailability.claude },
              { id: "gemini", name: "Gemini", available: settings.aiAvailability.gemini },
              { id: "mock", name: "Simulated", available: true },
            ]}
            value={settings.textProvider}
            onChange={(id) => chooseText(id as TextProviderId)}
          />

          <EngineRow
            icon={<ImageIcon size={15} />}
            label="Post visuals"
            options={[
              {
                id: "cloudflare",
                name: "Cloudflare",
                available: settings.aiAvailability.cloudflare,
              },
              { id: "gemini", name: "Gemini", available: settings.aiAvailability.gemini },
              { id: "mock", name: "Simulated", available: true },
            ]}
            value={settings.imageProvider}
            onChange={(id) => chooseImage(id as ImageProviderId)}
          />
        </Card>
      )}

      {/* Knowledge assets */}
      <Card className="space-y-3 p-5">
        <SectionTitle title={`Knowledge assets (${brain.assets.length})`} />
        <div className="space-y-2">
          {brain.assets.map((a) => {
            const Icon = ASSET_ICON[a.kind];
            return (
              <div key={a.id} className="flex items-start gap-3 rounded-xl border border-border p-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                  <Icon size={16} />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium">{a.name}</div>
                  <div className="text-xs text-muted">{a.summary}</div>
                </div>
              </div>
            );
          })}
        </div>
        <Button variant="secondary" className="w-full">
          <Plus size={15} /> Upload knowledge
        </Button>
      </Card>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium">{label}</label>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm outline-none focus:border-accent"
      />
    </div>
  );
}

function EngineRow({
  icon,
  label,
  options,
  value,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  options: { id: string; name: string; available: boolean }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-sm font-medium">
        <span className="text-muted">{icon}</span>
        {label}
      </div>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const active = o.id === value;
          return (
            <button
              key={o.id}
              type="button"
              disabled={!o.available}
              onClick={() => onChange(o.id)}
              title={o.available ? undefined : "No API key configured on the server"}
              className={
                "rounded-xl border px-3 py-1.5 text-sm transition " +
                (active
                  ? "border-accent bg-accent-soft font-semibold text-accent"
                  : "border-border hover:border-accent/50") +
                (o.available ? "" : " cursor-not-allowed opacity-40")
              }
            >
              {o.name}
              {!o.available && <span className="ml-1.5 text-[10px] uppercase">no key</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
