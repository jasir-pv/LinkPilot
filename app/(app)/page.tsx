"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import type { Analytics, BrandBrain, Occasion, Post } from "@/lib/types";
import { Card, ProgressRing, Button, Spinner, SectionTitle } from "@/components/ui";
import { PostCard } from "@/components/PostCard";
import { compact, daysUntil } from "@/lib/utils";
import { Sparkles, CalendarClock, CheckCircle2, TrendingUp, ArrowRight, CalendarHeart } from "lucide-react";

export default function DashboardPage() {
  const [brain, setBrain] = useState<BrandBrain | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [occasions, setOccasions] = useState<Occasion[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    const [b, p, a, o] = await Promise.all([
      api.getBrandBrain(),
      api.listPosts(),
      api.getAnalytics(),
      api.getOccasions(),
    ]);
    setBrain(b);
    setPosts(p);
    setAnalytics(a);
    setOccasions(o);
  }

  useEffect(() => {
    load();
  }, []);

  if (!brain || !analytics) {
    return (
      <div className="flex h-64 items-center justify-center text-muted">
        <Spinner className="text-accent" />
      </div>
    );
  }

  const pending = posts.filter((p) => p.status === "pending");
  const scheduled = posts.filter((p) => p.status === "scheduled");
  const published = posts.filter((p) => p.status === "published");
  const nextUp = [...scheduled].sort((a, b) =>
    (a.scheduledAt ?? "") > (b.scheduledAt ?? "") ? 1 : -1
  )[0];

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = occasions
    .filter((o) => {
      const d = new Date(o.date);
      d.setHours(0, 0, 0, 0);
      return d.getTime() >= today.getTime();
    })
    .slice(0, 3);

  async function approve(id: string) {
    setBusy(id);
    await api.updatePost(id, { status: "approved" });
    await load();
    setBusy(null);
  }

  const firstName = brain.name.split(" ")[0];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted">Good to see you,</p>
        <h1 className="text-2xl font-bold tracking-tight">{firstName} 👋</h1>
      </div>

      {/* Brand confidence + CTA */}
      <Card className="flex items-center gap-4 p-5">
        <ProgressRing value={brain.confidenceScore} label="brand" />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">Brand Confidence</h2>
          <p className="text-sm text-muted">
            Your Brand Brain is {brain.confidenceScore}% complete. Add more knowledge to sharpen your voice.
          </p>
        </div>
      </Card>

      {/* Quick actions */}
      <Link href="/studio">
        <Card className="flex items-center gap-4 bg-accent p-5 text-accent-fg transition hover:opacity-95">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/20">
            <Sparkles size={22} />
          </div>
          <div className="flex-1">
            <div className="font-semibold">Create a new post</div>
            <div className="text-sm text-white/80">Capture an idea — your agent writes it in your voice.</div>
          </div>
          <ArrowRight size={20} />
        </Card>
      </Link>

      {/* Suggested occasions */}
      {upcoming.length > 0 && (
        <div>
          <SectionTitle
            title="Suggested for you"
            action={
              <Link href="/studio" className="text-sm font-medium text-accent">
                See all
              </Link>
            }
          />
          <div className="space-y-2">
            {upcoming.map((o) => (
              <Link key={o.id} href={`/studio?occasion=${o.id}`}>
                <Card className="flex items-center gap-3 p-3 transition hover:border-accent/50">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <CalendarHeart size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium">{o.name}</span>
                      <span className="shrink-0 text-xs text-accent">{daysUntil(o.date)}</span>
                    </div>
                    <div className="line-clamp-1 text-xs text-muted">{o.blurb}</div>
                  </div>
                  <ArrowRight size={16} className="shrink-0 text-muted" />
                </Card>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Mini KPIs */}
      <div className="grid grid-cols-3 gap-3">
        <MiniStat icon={<CheckCircle2 size={16} />} value={String(pending.length)} label="To approve" href="/schedule" />
        <MiniStat icon={<CalendarClock size={16} />} value={String(scheduled.length)} label="Scheduled" href="/schedule" />
        <MiniStat icon={<TrendingUp size={16} />} value={compact(analytics.engagementGrowth.at(-1)?.value ?? 0)} label="Reach / wk" href="/analytics" />
      </div>

      {/* Next scheduled */}
      {nextUp && (
        <div>
          <SectionTitle
            title="Next up"
            action={
              <Link href="/schedule" className="text-sm font-medium text-accent">
                View schedule
              </Link>
            }
          />
          <PostCard post={nextUp} />
        </div>
      )}

      {/* Pending approvals */}
      <div>
        <SectionTitle title={`Awaiting approval (${pending.length})`} />
        {pending.length === 0 ? (
          <Card className="p-4 text-sm text-muted">Nothing to review. You&apos;re all caught up. ✨</Card>
        ) : (
          <div className="space-y-3">
            {pending.map((p) => (
              <PostCard
                key={p.id}
                post={p}
                footer={
                  <Button size="sm" onClick={() => approve(p.id)} disabled={busy === p.id}>
                    {busy === p.id ? <Spinner /> : <CheckCircle2 size={15} />} Approve
                  </Button>
                }
              />
            ))}
          </div>
        )}
      </div>

      {/* Recently published */}
      <div>
        <SectionTitle title="Recently published" />
        <div className="space-y-3">
          {published.slice(0, 2).map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
        </div>
      </div>
    </div>
  );
}

function MiniStat({
  icon,
  value,
  label,
  href,
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
  href: string;
}) {
  return (
    <Link href={href}>
      <Card className="p-3 text-center transition hover:border-accent/50">
        <div className="flex justify-center text-accent">{icon}</div>
        <div className="mt-1 text-xl font-bold tabular-nums">{value}</div>
        <div className="text-[11px] text-muted">{label}</div>
      </Card>
    </Link>
  );
}
