// Shared domain types for the PBOS prototype.

export type PostSource = "text" | "voice" | "image" | "document";

export type PostStatus =
  | "draft"
  | "pending"
  | "approved"
  | "scheduled"
  | "published";

/** The four post formats a user can generate. */
export type PostFormat = "text" | "image_text" | "image" | "video";

export type OccasionCategory = "national" | "festival" | "industry" | "awareness";

/** A curated event/day the app can auto-generate a post for. */
export interface Occasion {
  id: string;
  name: string;
  /** ISO date of the occasion. */
  date: string;
  category: OccasionCategory;
  /** Interest/topic tags this occasion resonates with. */
  tags: string[];
  blurb: string;
}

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
  /**
   * Public path to a generated image (e.g. "/generated/<uuid>.png").
   * Null or absent means render the CSS gradient poster instead.
   */
  imageUrl?: string | null;
}

/** Grounding facts about the user, passed to the generator for personalization. */
export interface BrandGrounding {
  name: string;
  headline: string;
  company: string;
  bio: string;
  /** Human summaries of the user's knowledge assets. */
  assetSummaries: string[];
}

/** Which backend generates post copy. */
export type TextProviderId = "claude" | "gemini" | "mock";

/** Which backend generates post visuals. */
export type ImageProviderId = "cloudflare" | "gemini" | "mock";

/** Records which backend actually produced each half of a draft. */
export interface ProviderTrace {
  text: TextProviderId;
  /** "none" means the format required no image. */
  image: ImageProviderId | "none";
}

export interface GeneratedDraft {
  text: string;
  hashtags: string[];
  visual: VisualSpec;
  format: PostFormat;
  /** Set for video format — the simulated clip length in seconds. */
  videoDurationSec: number | null;
  /** Which backend produced each half. Never hide a fallback from the UI. */
  provider: ProviderTrace;
}

export interface Post {
  id: string;
  source: PostSource;
  /** The raw idea/input the user supplied. */
  rawInput: string;
  text: string;
  hashtags: string[];
  visual: VisualSpec;
  format: PostFormat;
  /** Set for video format — the simulated clip length in seconds. */
  videoDurationSec: number | null;
  /** Name of the occasion this post was generated for, if any. */
  occasion: string | null;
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
  /** User-selected copy engine. Falls back to mock when its key is absent. */
  textProvider: TextProviderId;
  /** User-selected visual engine. Falls back to mock when its key is absent. */
  imageProvider: ImageProviderId;
}

/**
 * Which providers have credentials configured on the server. Booleans only —
 * keys themselves never leave the server.
 */
export interface AIAvailability {
  claude: boolean;
  gemini: boolean;
  cloudflare: boolean;
}

/** GET /api/settings — stored settings plus derived availability. */
export interface SettingsResponse extends Settings {
  aiAvailability: AIAvailability;
}

export interface GenerateRequest {
  source: PostSource;
  rawInput: string;
  /** Optional rewrite instruction (e.g. "shorter", "more data-driven"). */
  rewrite?: string;
  tone: ToneProfile;
  /** Desired output format; defaults to "image_text". */
  format?: PostFormat;
  /** When set, the post is themed around this occasion. */
  occasion?: { name: string; blurb: string } | null;
  /** Optional expertise topics to weave in for personalization. */
  topics?: string[];
  /** Facts about the user for grounding. Absent means fall back to tone only. */
  grounding?: BrandGrounding;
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
