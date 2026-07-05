"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import type { ToneProfile } from "@/lib/types";
import { Button, Spinner, Slider, Chip } from "@/components/ui";
import {
  Linkedin,
  Check,
  FileText,
  User,
  MessageSquare,
  Building2,
  Sparkles,
  ArrowRight,
} from "lucide-react";

const SUGGESTED_TOPICS = [
  "Applied AI",
  "Product Strategy",
  "Leadership",
  "Founder Journey",
  "Marketing",
  "Engineering",
  "Design",
  "Growth",
];

const KNOWLEDGE = [
  { key: "profile", label: "LinkedIn profile", icon: User },
  { key: "resume", label: "Resume / CV", icon: FileText },
  { key: "past_post", label: "Past posts", icon: MessageSquare },
  { key: "company", label: "Company info", icon: Building2 },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [headline, setHeadline] = useState("");
  const [company, setCompany] = useState("");
  const [linkedin, setLinkedin] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [knowledge, setKnowledge] = useState<string[]>(["profile"]);
  const [topics, setTopics] = useState<string[]>(["Applied AI"]);
  const [tone, setTone] = useState<ToneProfile>({ formality: 45, energy: 65, emoji: 50 });

  const steps = ["Profile", "Connect", "Knowledge", "Voice"];

  function connect() {
    setConnecting(true);
    setTimeout(() => {
      setLinkedin(true);
      setConnecting(false);
    }, 1400);
  }

  function toggle<T>(arr: T[], v: T, set: (a: T[]) => void) {
    set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  }

  async function finish() {
    setSaving(true);
    try {
      await api.completeOnboarding({
        name: name || "New User",
        headline,
        company,
        bio: headline ? `${headline}. Building in public.` : "",
        expertiseTopics: topics,
        tone,
        linkedinConnected: linkedin,
      });
      router.push("/");
    } finally {
      setSaving(false);
    }
  }

  const canNext =
    step === 0 ? name.trim().length > 0 : step === 2 ? knowledge.length > 0 : true;

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col px-5 py-8">
      {/* Brand */}
      <div className="mb-6 flex items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-accent-fg font-black">
          P
        </div>
        <span className="font-bold">PBOS</span>
      </div>

      {/* Progress */}
      <div className="mb-8 flex gap-1.5">
        {steps.map((s, i) => (
          <div
            key={s}
            className={
              "h-1.5 flex-1 rounded-full transition " +
              (i <= step ? "bg-accent" : "bg-border")
            }
          />
        ))}
      </div>

      <div className="flex-1">
        {step === 0 && (
          <Step title="Let's set up your brand" subtitle="Tell us who you are.">
            <TextField label="Full name" value={name} onChange={setName} placeholder="Aneesh K" />
            <TextField
              label="Headline"
              value={headline}
              onChange={setHeadline}
              placeholder="Founder & Product Lead"
            />
            <TextField label="Company" value={company} onChange={setCompany} placeholder="Curanova" />
          </Step>
        )}

        {step === 1 && (
          <Step title="Connect LinkedIn" subtitle="So PBOS can publish on your behalf.">
            <button
              onClick={connect}
              disabled={linkedin || connecting}
              className={
                "flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition " +
                (linkedin
                  ? "border-success bg-success/10"
                  : "border-border hover:border-accent")
              }
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0a66c2] text-white">
                <Linkedin size={22} />
              </div>
              <div className="flex-1">
                <div className="font-semibold">
                  {linkedin ? "LinkedIn connected" : "Connect LinkedIn"}
                </div>
                <div className="text-sm text-muted">
                  {linkedin ? "You're all set." : "Simulated for this prototype."}
                </div>
              </div>
              {connecting ? (
                <Spinner className="text-accent" />
              ) : linkedin ? (
                <Check className="text-success" size={22} />
              ) : (
                <ArrowRight size={20} className="text-muted" />
              )}
            </button>
            <p className="text-center text-xs text-muted">
              You can skip and connect later.
            </p>
          </Step>
        )}

        {step === 2 && (
          <Step title="Build your Brand Brain" subtitle="What should your agent learn from?">
            <div className="grid grid-cols-2 gap-3">
              {KNOWLEDGE.map(({ key, label, icon: Icon }) => {
                const on = knowledge.includes(key);
                return (
                  <button
                    key={key}
                    onClick={() => toggle(knowledge, key, setKnowledge)}
                    className={
                      "flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition " +
                      (on ? "border-accent bg-accent-soft" : "border-border hover:border-accent/40")
                    }
                  >
                    <div
                      className={
                        "flex h-9 w-9 items-center justify-center rounded-lg " +
                        (on ? "bg-accent text-accent-fg" : "bg-bg text-muted")
                      }
                    >
                      {on ? <Check size={16} /> : <Icon size={16} />}
                    </div>
                    <span className="text-sm font-medium">{label}</span>
                  </button>
                );
              })}
            </div>
          </Step>
        )}

        {step === 3 && (
          <Step title="Tune your voice" subtitle="Pick topics and how you sound.">
            <div>
              <label className="mb-2 block text-sm font-medium">Expertise topics</label>
              <div className="flex flex-wrap gap-2">
                {SUGGESTED_TOPICS.map((t) => {
                  const on = topics.includes(t);
                  return (
                    <button key={t} onClick={() => toggle(topics, t, setTopics)}>
                      <Chip
                        className={on ? "" : "bg-bg text-muted"}
                      >
                        {on && <Check size={12} />} {t}
                      </Chip>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-4 pt-2">
              <Slider label="Formality" value={tone.formality} onChange={(v) => setTone({ ...tone, formality: v })} leftLabel="Casual" rightLabel="Formal" />
              <Slider label="Energy" value={tone.energy} onChange={(v) => setTone({ ...tone, energy: v })} leftLabel="Calm" rightLabel="High-energy" />
              <Slider label="Emoji" value={tone.emoji} onChange={(v) => setTone({ ...tone, emoji: v })} leftLabel="None" rightLabel="Emoji-forward" />
            </div>
          </Step>
        )}
      </div>

      {/* Footer nav */}
      <div className="mt-8 flex gap-3">
        {step > 0 && (
          <Button variant="secondary" onClick={() => setStep(step - 1)} disabled={saving}>
            Back
          </Button>
        )}
        {step < steps.length - 1 ? (
          <Button className="flex-1" onClick={() => setStep(step + 1)} disabled={!canNext}>
            Continue <ArrowRight size={16} />
          </Button>
        ) : (
          <Button className="flex-1" onClick={finish} disabled={saving}>
            {saving ? <Spinner /> : <Sparkles size={16} />} Enter PBOS
          </Button>
        )}
      </div>
    </div>
  );
}

function Step({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium">{label}</label>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-border bg-bg px-3 py-2.5 text-sm outline-none focus:border-accent"
      />
    </div>
  );
}
