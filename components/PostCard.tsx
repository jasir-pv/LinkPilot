"use client";

import type { Post } from "@/lib/types";
import { Card, StatusBadge } from "@/components/ui";
import { Poster } from "@/components/Poster";
import { FormatBadge } from "@/components/formats";
import { compact, relativeDay } from "@/lib/utils";
import { Heart, MessageCircle, Repeat2, CalendarHeart } from "lucide-react";

export function PostCard({
  post,
  footer,
  showVisual = true,
}: {
  post: Post;
  footer?: React.ReactNode;
  showVisual?: boolean;
}) {
  const hasVisual = post.format !== "text";
  return (
    <Card className="overflow-hidden">
      <div className="flex gap-3 p-4">
        {showVisual && hasVisual && (
          <div className="hidden w-28 shrink-0 sm:block">
            <Poster
              visual={post.visual}
              compact
              video={post.format === "video"}
              durationSec={post.videoDurationSec}
            />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <StatusBadge status={post.status} />
            <FormatBadge format={post.format} />
            {post.occasion && (
              <span className="flex items-center gap-1 text-xs text-accent">
                <CalendarHeart size={12} /> {post.occasion}
              </span>
            )}
            <span className="ml-auto text-xs text-muted">
              {relativeDay(post.scheduledAt ?? post.createdAt)}
            </span>
          </div>
          <p className="whitespace-pre-line text-sm leading-relaxed text-fg line-clamp-4">
            {post.text}
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            {post.hashtags.map((h) => (
              <span key={h} className="text-xs font-medium text-accent">
                {h}
              </span>
            ))}
          </div>
          {post.metrics && (
            <div className="mt-3 flex gap-4 text-xs text-muted">
              <span className="flex items-center gap-1">
                <Heart size={13} /> {compact(post.metrics.likes)}
              </span>
              <span className="flex items-center gap-1">
                <MessageCircle size={13} /> {compact(post.metrics.comments)}
              </span>
              <span className="flex items-center gap-1">
                <Repeat2 size={13} /> {compact(post.metrics.shares)}
              </span>
              <span className="ml-auto">{compact(post.metrics.impressions)} impressions</span>
            </div>
          )}
          {footer && <div className="mt-3 flex flex-wrap gap-2">{footer}</div>}
        </div>
      </div>
    </Card>
  );
}
