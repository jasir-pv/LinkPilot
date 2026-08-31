import type {
  Analytics,
  BrandBrain,
  Occasion,
  Post,
  PostStatus,
  Settings,
  TimePoint,
} from "@/lib/types";

/**
 * In-memory singleton store. Seeded with demo data so every screen is
 * populated on first load. State resets when the dev server restarts —
 * acceptable for a prototype. Persisted on globalThis so Next.js hot-reload
 * and route handlers share one instance.
 */
interface StoreState {
  brandBrain: BrandBrain;
  posts: Post[];
  settings: Settings;
  onboarded: boolean;
  seq: number;
}

const ALLOWED_TRANSITIONS: Record<PostStatus, PostStatus[]> = {
  draft: ["pending", "scheduled"],
  pending: ["approved", "draft"],
  approved: ["scheduled", "published"],
  scheduled: ["published", "approved"],
  published: [],
};

function daysFromNow(days: number, hour = 9): string {
  // Deterministic base date (no Date.now — keeps behaviour reproducible).
  const base = new Date("2026-07-05T00:00:00.000Z").getTime();
  const d = new Date(base + days * 86400000);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString();
}

function seed(): StoreState {
  const brandBrain: BrandBrain = {
    name: "Aneesh K",
    headline: "Founder & Product Lead · Building PBOS",
    company: "Curanova",
    bio: "I build AI products that give professionals their time back. Writing about product, applied AI, and building in public.",
    expertiseTopics: ["Applied AI", "Product Strategy", "Founder Journey", "Personal Branding"],
    tone: { formality: 45, energy: 65, emoji: 55 },
    assets: [
      { id: "a1", kind: "profile", name: "LinkedIn profile", summary: "Headline, about, and experience imported.", addedAt: daysFromNow(-30) },
      { id: "a2", kind: "resume", name: "Resume_2026.pdf", summary: "Career history and skills; used for expertise grounding.", addedAt: daysFromNow(-30) },
      { id: "a3", kind: "past_post", name: "42 previous posts", summary: "Learned voice: punchy hooks, list-driven bodies, question CTAs.", addedAt: daysFromNow(-28) },
      { id: "a4", kind: "company", name: "Curanova one-pager", summary: "Company positioning and product messaging.", addedAt: daysFromNow(-20) },
    ],
    confidenceScore: 82,
    linkedinConnected: true,
  };

  const posts: Post[] = [
    {
      id: "p1",
      source: "voice",
      rawInput: "Voice note: why we killed our roadmap and switched to a bet-based system.",
      text:
        "🚀 We killed our roadmap last quarter.\n\nInstead of a 12-month plan nobody believed, we run on bets.\n\n→ Each bet has one owner and a 6-week clock.\n→ We kill the bottom 20% every cycle.\n→ Shipping cadence doubled.\n\nWhat's your planning horizon? 👇",
      hashtags: ["#Product", "#Startups", "#PBOS"],
      visual: { gradient: ["#6d4aff", "#a855f7"], headline: "We Killed Our Roadmap", motif: "arc" },
      format: "image_text",
      videoDurationSec: null,
      occasion: null,
      status: "published",
      scheduledAt: daysFromNow(-3),
      createdAt: daysFromNow(-4),
      metrics: { impressions: 12480, likes: 342, comments: 58, shares: 27 },
    },
    {
      id: "p2",
      source: "text",
      rawInput: "The one AI habit that saved me 6 hours a week.",
      text:
        "The one AI habit that saved me 6 hours a week:\n\nI stopped writing first drafts.\n\nNow I capture the raw idea in 20 seconds and let my brand agent shape it in my voice.\n\nEditing > drafting. Every time.",
      hashtags: ["#AI", "#Productivity", "#PBOS"],
      visual: { gradient: ["#0ea5e9", "#6366f1"], headline: "The One AI Habit", motif: "grid" },
      format: "text",
      videoDurationSec: null,
      occasion: null,
      status: "published",
      scheduledAt: daysFromNow(-1),
      createdAt: daysFromNow(-2),
      metrics: { impressions: 8210, likes: 210, comments: 33, shares: 14 },
    },
    {
      id: "p3",
      source: "text",
      rawInput: "Hiring for taste over experience.",
      text:
        "I've started hiring for taste over experience.\n\nExperience tells you what worked before.\nTaste tells you what will work next.\n\n→ Show me what you'd cut.\n→ Show me what you'd never ship.\n\nThe editors always win.",
      hashtags: ["#Hiring", "#Leadership", "#PBOS"],
      visual: { gradient: ["#f97316", "#db2777"], headline: "Taste Over Experience", motif: "waves" },
      format: "image_text",
      videoDurationSec: null,
      occasion: null,
      status: "scheduled",
      scheduledAt: daysFromNow(1, 10),
      createdAt: daysFromNow(-1),
      metrics: null,
    },
    {
      id: "p4",
      source: "image",
      rawInput: "Photo from the offsite + reflection on team energy.",
      text:
        "Two days offsite. Zero slides.\n\nJust the team, a whiteboard, and hard questions.\n\nThe best strategy doc we've ever written fit on a napkin.",
      hashtags: ["#Team", "#Culture", "#PBOS"],
      visual: { gradient: ["#10b981", "#0ea5e9"], headline: "Zero Slides", motif: "orbit" },
      format: "image_text",
      videoDurationSec: null,
      occasion: null,
      status: "approved",
      scheduledAt: daysFromNow(2, 15),
      createdAt: daysFromNow(-1),
      metrics: null,
    },
    {
      id: "p5",
      source: "document",
      rawInput: "Turn the Q2 investor update into a public lesson on retention.",
      text:
        "Retention is the only growth metric that tells the truth.\n\nEveryone can buy an install.\nNobody can buy a habit.\n\nHere's the one cohort chart I check every Monday morning.",
      hashtags: ["#Growth", "#SaaS", "#PBOS"],
      visual: { gradient: ["#8b5cf6", "#ec4899"], headline: "Retention Is Truth", motif: "beam" },
      format: "image_text",
      videoDurationSec: null,
      occasion: null,
      status: "pending",
      scheduledAt: null,
      createdAt: daysFromNow(0),
      metrics: null,
    },
    {
      id: "p6",
      source: "text",
      rawInput: "Draft: building in public is a compounding asset.",
      text:
        "Building in public isn't marketing.\n\nIt's a compounding asset.\n\nEvery post is a seed that keeps returning leads, hires, and ideas months later.",
      hashtags: ["#BuildInPublic", "#Founder", "#PBOS"],
      visual: { gradient: ["#6d4aff", "#a855f7"], headline: "Compounding In Public", motif: "arc" },
      format: "video",
      videoDurationSec: 25,
      occasion: null,
      status: "draft",
      scheduledAt: null,
      createdAt: daysFromNow(0),
      metrics: null,
    },
  ];

  return {
    brandBrain,
    posts,
    settings: {
      autopilot: false,
      approvalRequired: true,
      textProvider: "gemini",
      imageProvider: "cloudflare",
    },
    onboarded: true,
    seq: 100,
  };
}

const g = globalThis as unknown as { __pbosStore?: StoreState };
if (!g.__pbosStore) {
  g.__pbosStore = seed();
}
const state = g.__pbosStore;

/** Reset to seeded state — used by tests. */
export function resetStore(): void {
  g.__pbosStore = seed();
  Object.assign(state, g.__pbosStore);
}

// --- Brand Brain ---

export function getBrandBrain(): BrandBrain {
  return state.brandBrain;
}

export function setBrandBrain(patch: Partial<BrandBrain>): BrandBrain {
  state.brandBrain = { ...state.brandBrain, ...patch };
  state.brandBrain.confidenceScore = computeConfidence(state.brandBrain);
  return state.brandBrain;
}

/** Confidence rises with completeness of the brain. */
export function computeConfidence(b: BrandBrain): number {
  let score = 0;
  if (b.name) score += 8;
  if (b.headline) score += 10;
  if (b.bio && b.bio.length > 40) score += 14;
  if (b.linkedinConnected) score += 12;
  score += Math.min(b.expertiseTopics.length, 4) * 6; // up to 24
  score += Math.min(b.assets.length, 4) * 8; // up to 32
  return Math.min(100, score);
}

// --- Posts ---

export function listPosts(): Post[] {
  return [...state.posts].sort(
    (a, b) => (b.createdAt > a.createdAt ? 1 : -1)
  );
}

export function getPost(id: string): Post | undefined {
  return state.posts.find((p) => p.id === id);
}

export interface CreatePostInput {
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
}

export function createPost(input: CreatePostInput): Post {
  const post: Post = {
    id: `p${++state.seq}`,
    source: input.source,
    rawInput: input.rawInput,
    text: input.text,
    hashtags: input.hashtags,
    visual: input.visual,
    format: input.format ?? "image_text",
    videoDurationSec: input.videoDurationSec ?? null,
    occasion: input.occasion ?? null,
    status: input.status ?? "draft",
    scheduledAt: input.scheduledAt ?? null,
    createdAt: daysFromNow(0, 12),
    metrics: null,
  };
  state.posts.unshift(post);
  return post;
}

export function updatePost(id: string, patch: Partial<Post>): Post | undefined {
  const post = getPost(id);
  if (!post) return undefined;
  Object.assign(post, patch);
  return post;
}

export class TransitionError extends Error {}

/**
 * Move a post to a new status, enforcing the allowed state machine.
 * When autopilot is on, a `pending` post auto-advances to `approved`.
 */
export function transition(
  id: string,
  next: PostStatus,
  scheduledAt?: string | null
): Post {
  const post = getPost(id);
  if (!post) throw new TransitionError(`Post ${id} not found`);
  if (post.status === next) return post;
  if (!ALLOWED_TRANSITIONS[post.status].includes(next)) {
    throw new TransitionError(
      `Cannot move post from ${post.status} to ${next}`
    );
  }
  post.status = next;
  if (scheduledAt !== undefined) post.scheduledAt = scheduledAt;
  if (next === "published" && !post.metrics) {
    post.metrics = { impressions: 0, likes: 0, comments: 0, shares: 0 };
    if (!post.scheduledAt) post.scheduledAt = daysFromNow(0, 12);
  }
  return post;
}

// --- Settings ---

export function getSettings(): Settings {
  return state.settings;
}

export function setSettings(patch: Partial<Settings>): Settings {
  state.settings = { ...state.settings, ...patch };
  // Turning on autopilot auto-approves everything currently pending.
  if (state.settings.autopilot) {
    for (const p of state.posts) {
      if (p.status === "pending") p.status = "approved";
    }
  }
  return state.settings;
}

// --- Onboarding ---

export function isOnboarded(): boolean {
  return state.onboarded;
}

export function completeOnboarding(brain: Partial<BrandBrain>): BrandBrain {
  setBrandBrain(brain);
  state.onboarded = true;
  return state.brandBrain;
}

// --- Occasions ---

/** Curated calendar of days/events the app can auto-generate posts for. */
const OCCASIONS: Occasion[] = [
  { id: "o1", name: "US Independence Day", date: "2026-07-04", category: "national", tags: ["Founder Journey", "Leadership"], blurb: "Celebrate independence — a natural moment to talk freedom, ownership, and building on your own terms." },
  { id: "o2", name: "AI Appreciation Day", date: "2026-07-16", category: "industry", tags: ["Applied AI", "Product Strategy"], blurb: "The day to share how AI is changing your craft and where you think it's headed." },
  { id: "o3", name: "India Independence Day", date: "2026-08-15", category: "national", tags: ["Founder Journey"], blurb: "Reflect on progress, resilience, and the freedom to build." },
  { id: "o4", name: "Programmers' Day", date: "2026-09-13", category: "industry", tags: ["Engineering", "Applied AI"], blurb: "Celebrate the people who ship. Share a lesson from the trenches." },
  { id: "o5", name: "World Mental Health Day", date: "2026-10-10", category: "awareness", tags: ["Leadership", "Culture"], blurb: "Open up about sustainable work, burnout, and looking after your team." },
  { id: "o6", name: "Diwali", date: "2026-11-08", category: "festival", tags: ["Culture"], blurb: "Festival of lights — themes of renewal, gratitude, and new beginnings." },
  { id: "o7", name: "World Kindness Day", date: "2026-11-13", category: "awareness", tags: ["Culture", "Leadership"], blurb: "A moment to spotlight generosity in how you lead and collaborate." },
  { id: "o8", name: "Global Entrepreneurship Week", date: "2026-11-16", category: "industry", tags: ["Founder Journey", "Growth"], blurb: "Rally founders — share your origin story or hard-won advice." },
  { id: "o9", name: "Thanksgiving", date: "2026-11-26", category: "festival", tags: ["Culture"], blurb: "Gratitude posts land well — thank your team, mentors, and customers." },
  { id: "o10", name: "Christmas", date: "2026-12-25", category: "festival", tags: ["Culture"], blurb: "Warm, reflective end-of-year messaging." },
  { id: "o11", name: "New Year's Day", date: "2027-01-01", category: "festival", tags: ["Founder Journey", "Growth"], blurb: "Set the tone for the year — goals, lessons, and what you're building next." },
  { id: "o12", name: "Data Privacy Day", date: "2027-01-28", category: "awareness", tags: ["Applied AI", "Product Strategy"], blurb: "Speak to trust, security, and responsible AI in your product." },
];

export function listOccasions(): Occasion[] {
  return [...OCCASIONS].sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** The next `count` occasions dated today or later. */
export function upcomingOccasions(count: number): Occasion[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return listOccasions()
    .filter((o) => new Date(o.date).getTime() >= today.getTime())
    .slice(0, count);
}

// --- Analytics ---

export function getAnalytics(): Analytics {
  const published = state.posts.filter((p) => p.status === "published");
  const decided = state.posts.filter((p) =>
    ["approved", "scheduled", "published"].includes(p.status)
  ).length;
  const reviewed = state.posts.filter((p) =>
    ["approved", "scheduled", "published", "pending"].includes(p.status)
  ).length;

  const statuses: PostStatus[] = [
    "draft",
    "pending",
    "approved",
    "scheduled",
    "published",
  ];
  const statusBreakdown = statuses.map((status) => ({
    status,
    count: state.posts.filter((p) => p.status === status).length,
  }));

  const postingConsistency: TimePoint[] = [
    { label: "W1", value: 3 },
    { label: "W2", value: 4 },
    { label: "W3", value: 4 },
    { label: "W4", value: 5 },
    { label: "W5", value: 5 },
    { label: "W6", value: 6 },
  ];
  const engagementGrowth: TimePoint[] = [
    { label: "W1", value: 4200 },
    { label: "W2", value: 5100 },
    { label: "W3", value: 6800 },
    { label: "W4", value: 8210 },
    { label: "W5", value: 10400 },
    { label: "W6", value: 12480 },
  ];
  const confidenceTrend: TimePoint[] = [
    { label: "W1", value: 48 },
    { label: "W2", value: 57 },
    { label: "W3", value: 64 },
    { label: "W4", value: 71 },
    { label: "W5", value: 77 },
    { label: "W6", value: state.brandBrain.confidenceScore },
  ];

  return {
    kpis: {
      weeklyConsistency: 86,
      engagementGrowth: 42,
      approvalRate: reviewed ? Math.round((decided / reviewed) * 100) : 0,
      autopilotAdoption: state.settings.autopilot ? 64 : 18,
      timeSavedHours: 6 * Math.max(published.length, 1),
      brandConfidence: state.brandBrain.confidenceScore,
    },
    postingConsistency,
    engagementGrowth,
    confidenceTrend,
    statusBreakdown,
  };
}
