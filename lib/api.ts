"use client";

import type {
  Analytics,
  BrandBrain,
  GenerateRequest,
  GeneratedDraft,
  Occasion,
  Post,
  PostStatus,
  Settings,
  SettingsResponse,
} from "@/lib/types";

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getBrandBrain: () => fetch("/api/brand-brain").then(json<BrandBrain>),
  updateBrandBrain: (patch: Partial<BrandBrain>) =>
    fetch("/api/brand-brain", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    }).then(json<BrandBrain>),

  generate: (req: GenerateRequest) =>
    fetch("/api/generate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(req),
    }).then(json<GeneratedDraft>),

  getOccasions: () => fetch("/api/occasions").then(json<Occasion[]>),
  batchGenerateOccasions: (count: number, format?: Post["format"]) =>
    fetch("/api/occasions/generate-batch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ count, format }),
    }).then(json<{ created: Post[]; count: number }>),

  listPosts: () => fetch("/api/posts").then(json<Post[]>),
  createPost: (input: {
    source: Post["source"];
    rawInput: string;
    text: string;
    hashtags: string[];
    visual: Post["visual"];
    format?: Post["format"];
    videoDurationSec?: number | null;
    occasion?: string | null;
    status?: PostStatus;
    scheduledAt?: string | null;
  }) =>
    fetch("/api/posts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    }).then(json<Post>),
  updatePost: (
    id: string,
    patch: {
      status?: PostStatus;
      scheduledAt?: string | null;
      text?: string;
      hashtags?: string[];
      visual?: Post["visual"];
    }
  ) =>
    fetch(`/api/posts/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    }).then(json<Post>),

  getAnalytics: () => fetch("/api/analytics").then(json<Analytics>),

  getSettings: () => fetch("/api/settings").then(json<SettingsResponse>),
  updateSettings: (patch: Partial<Settings>) =>
    fetch("/api/settings", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    }).then(json<SettingsResponse>),

  completeOnboarding: (brain: Partial<BrandBrain>) =>
    fetch("/api/onboarding", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(brain),
    }).then(json<BrandBrain>),
};
