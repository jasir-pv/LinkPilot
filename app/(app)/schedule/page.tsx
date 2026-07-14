"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Post, PostStatus, Settings } from "@/lib/types";
import { Card, Button, Spinner, Toggle, SectionTitle, EmptyState } from "@/components/ui";
import { PostCard } from "@/components/PostCard";
import { PageHeader } from "@/components/PageHeader";
import { Zap, Check, X, Send, CalendarClock, Rocket, Sparkles } from "lucide-react";

const GROUPS: { status: PostStatus; title: string }[] = [
  { status: "pending", title: "Awaiting approval" },
  { status: "approved", title: "Approved" },
  { status: "scheduled", title: "Scheduled" },
  { status: "draft", title: "Drafts" },
  { status: "published", title: "Published" },
];

export default function SchedulePage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [createdBanner, setCreatedBanner] = useState<number | null>(null);

  async function load() {
    const [p, s] = await Promise.all([api.listPosts(), api.getSettings()]);
    setPosts(p);
    setSettings(s);
    setLoading(false);
  }
  useEffect(() => {
    load();
    const n = Number(new URLSearchParams(window.location.search).get("created"));
    if (n > 0) {
      setCreatedBanner(n);
      window.history.replaceState(null, "", "/schedule");
    }
  }, []);

  async function move(id: string, status: PostStatus, scheduledAt?: string | null) {
    setBusy(id);
    try {
      await api.updatePost(id, { status, scheduledAt });
      await load();
    } finally {
      setBusy(null);
    }
  }

  async function toggleAutopilot(v: boolean) {
    setSettings((s) => (s ? { ...s, autopilot: v } : s));
    await api.updateSettings({ autopilot: v });
    await load();
  }

  function tomorrow() {
    return new Date(Date.now() + 86400000).toISOString();
  }

  if (loading || !settings) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner className="text-accent" />
      </div>
    );
  }

  const scheduled = posts.filter((p) => p.status === "scheduled" || p.status === "approved");

  return (
    <div className="space-y-6">
      <PageHeader title="Schedule" subtitle="Review, approve, and time your posts." />

      {createdBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm text-accent">
          <Sparkles size={16} />
          <span>
            <strong>{createdBanner} draft{createdBanner > 1 ? "s" : ""}</strong> generated for
            upcoming occasions — review them in <strong>Drafts</strong> below.
          </span>
        </div>
      )}

      {/* Autopilot */}
      <Card className="flex items-center gap-4 p-5">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent">
          <Zap size={22} />
        </div>
        <div className="flex-1">
          <div className="font-semibold">Autopilot</div>
          <div className="text-sm text-muted">
            {settings.autopilot
              ? "On — new posts are auto-approved and published on schedule."
              : "Off — you approve every post before it publishes."}
          </div>
        </div>
        <Toggle checked={settings.autopilot} onChange={toggleAutopilot} />
      </Card>

      {/* Week calendar */}
      <WeekCalendar posts={scheduled} />

      {/* Grouped queue */}
      {GROUPS.map(({ status, title }) => {
        const items = posts.filter((p) => p.status === status);
        if (items.length === 0) return null;
        return (
          <div key={status}>
            <SectionTitle title={`${title} (${items.length})`} />
            <div className="space-y-3">
              {items.map((p) => (
                <PostCard
                  key={p.id}
                  post={p}
                  footer={
                    <Actions
                      post={p}
                      busy={busy === p.id}
                      onMove={move}
                      scheduleTime={tomorrow}
                    />
                  }
                />
              ))}
            </div>
          </div>
        );
      })}

      {posts.length === 0 && (
        <EmptyState title="No posts yet" subtitle="Create your first post in the Studio." />
      )}
    </div>
  );
}

function Actions({
  post,
  busy,
  onMove,
  scheduleTime,
}: {
  post: Post;
  busy: boolean;
  onMove: (id: string, status: PostStatus, scheduledAt?: string | null) => void;
  scheduleTime: () => string;
}) {
  if (busy) return <Spinner className="text-accent" />;
  switch (post.status) {
    case "draft":
      return (
        <>
          <Button size="sm" variant="secondary" onClick={() => onMove(post.id, "pending")}>
            <Send size={14} /> Submit
          </Button>
          <Button size="sm" onClick={() => onMove(post.id, "scheduled", scheduleTime())}>
            <CalendarClock size={14} /> Schedule
          </Button>
        </>
      );
    case "pending":
      return (
        <>
          <Button size="sm" onClick={() => onMove(post.id, "approved")}>
            <Check size={14} /> Approve
          </Button>
          <Button size="sm" variant="danger" onClick={() => onMove(post.id, "draft")}>
            <X size={14} /> Reject
          </Button>
        </>
      );
    case "approved":
      return (
        <>
          <Button size="sm" variant="secondary" onClick={() => onMove(post.id, "scheduled", scheduleTime())}>
            <CalendarClock size={14} /> Schedule
          </Button>
          <Button size="sm" onClick={() => onMove(post.id, "published")}>
            <Rocket size={14} /> Publish now
          </Button>
        </>
      );
    case "scheduled":
      return (
        <Button size="sm" onClick={() => onMove(post.id, "published")}>
          <Rocket size={14} /> Publish now
        </Button>
      );
    default:
      return null;
  }
}

function WeekCalendar({ posts }: { posts: Post[] }) {
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    return d;
  });

  function postsOn(d: Date) {
    return posts.filter((p) => {
      if (!p.scheduledAt) return false;
      const pd = new Date(p.scheduledAt);
      return pd.toDateString() === d.toDateString();
    });
  }

  return (
    <Card className="p-4">
      <div className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">
        Next 7 days
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((d, i) => {
          const items = postsOn(d);
          return (
            <div key={i} className="rounded-lg border border-border p-1.5 text-center">
              <div className="text-[10px] font-medium text-muted">
                {d.toLocaleDateString("en-US", { weekday: "short" })}
              </div>
              <div className="text-sm font-bold">{d.getDate()}</div>
              <div className="mt-1 flex flex-col gap-0.5">
                {items.map((p) => (
                  <div
                    key={p.id}
                    className="h-1.5 rounded-full"
                    style={{ background: p.visual.gradient[0] }}
                    title={p.visual.headline}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
