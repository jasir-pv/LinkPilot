// Shared domain types for the PBOS prototype.

export type PostSource = "text" | "voice" | "image" | "document";

export type PostStatus =
  | "draft"
  | "pending"
  | "approved"
  | "scheduled"
  | "published";

/** Tone profile learned during onboarding / editable in the Brand Brain. */
export interface ToneProfile {
  /** 0 = casual, 100 = formal */
  formality: number;
  /** 0 = calm, 100 = high-energy */
  energy: number;
  /** 0 = no emoji, 100 = emoji-forward */
  emoji: number;
}

export interface Asset {
  id: string;
  kind: "resume" | "document" | "past_post" | "profile" | "company";
  name: string;
  /** Short human summary of what PBOS learned from this asset. */
  summary: string;
  addedAt: string;
}

export interface BrandBrain {
  name: string;
  headline: string;
  company: string;
  /** Long-form "about" the AI uses for grounding. */
  bio: string;
  expertiseTopics: string[];
  tone: ToneProfile;
  assets: Asset[];
  /** 0-100 readiness score derived from how complete the brain is. */
  confidenceScore: number;
  linkedinConnected: boolean;
}

/** A generated visual descriptor — rendered client-side as a CSS poster. */
export interface VisualSpec {
  /** Two hex stops for the gradient background. */
  gradient: [string, string];
  headline: string;
  motif: string;
}

export interface GeneratedDraft {
  text: string;
  hashtags: string[];
  visual: VisualSpec;
}

export interface Post {
  id: string;
  source: PostSource;
  /** The raw idea/input the user supplied. */
  rawInput: string;
  text: string;
  hashtags: string[];
  visual: VisualSpec;
  status: PostStatus;
  /** ISO timestamp; set when scheduled/published. */
  scheduledAt: string | null;
  createdAt: string;
  metrics: PostMetrics | null;
}

export interface PostMetrics {
  impressions: number;
  likes: number;
  comments: number;
  shares: number;
}

export interface Settings {
  /** Autopilot auto-approves pending posts and publishes on schedule. */
  autopilot: boolean;
  approvalRequired: boolean;
}

export interface GenerateRequest {
  source: PostSource;
  rawInput: string;
  /** Optional rewrite instruction (e.g. "shorter", "more data-driven"). */
  rewrite?: string;
  tone: ToneProfile;
}

export interface TimePoint {
  label: string;
  value: number;
}

export interface Analytics {
  kpis: {
    weeklyConsistency: number; // % of target posting days hit
    engagementGrowth: number; // % vs previous period
    approvalRate: number; // % of drafts approved
    autopilotAdoption: number; // % of posts published via autopilot
    timeSavedHours: number;
    brandConfidence: number;
  };
  postingConsistency: TimePoint[];
  engagementGrowth: TimePoint[];
  confidenceTrend: TimePoint[];
  statusBreakdown: { status: PostStatus; count: number }[];
}
