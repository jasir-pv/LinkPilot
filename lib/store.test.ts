import { describe, it, expect, beforeEach } from "vitest";
import {
  resetStore,
  listPosts,
  createPost,
  transition,
  TransitionError,
  setSettings,
  getBrandBrain,
  setBrandBrain,
  computeConfidence,
} from "@/lib/store";
import type { VisualSpec } from "@/lib/types";

const visual: VisualSpec = { gradient: ["#000", "#fff"], headline: "H", motif: "arc" };

function newDraft() {
  return createPost({
    source: "text",
    rawInput: "idea",
    text: "body",
    hashtags: ["#PBOS"],
    visual,
  });
}

describe("store transitions", () => {
  beforeEach(() => resetStore());

  it("follows the happy path draft → pending → approved → scheduled → published", () => {
    const p = newDraft();
    expect(p.status).toBe("draft");
    expect(transition(p.id, "pending").status).toBe("pending");
    expect(transition(p.id, "approved").status).toBe("approved");
    expect(transition(p.id, "scheduled", "2026-07-10T09:00:00Z").status).toBe("scheduled");
    const pub = transition(p.id, "published");
    expect(pub.status).toBe("published");
    expect(pub.metrics).not.toBeNull();
  });

  it("rejects an illegal transition", () => {
    const p = newDraft();
    expect(() => transition(p.id, "published")).toThrow(TransitionError);
  });

  it("throws for an unknown post", () => {
    expect(() => transition("nope", "pending")).toThrow(TransitionError);
  });

  it("autopilot auto-approves pending posts", () => {
    const p = newDraft();
    transition(p.id, "pending");
    setSettings({ autopilot: true });
    const updated = listPosts().find((x) => x.id === p.id)!;
    expect(updated.status).toBe("approved");
  });
});

describe("brand confidence", () => {
  beforeEach(() => resetStore());

  it("recomputes and increases as topics are added", () => {
    const before = getBrandBrain().confidenceScore;
    setBrandBrain({ expertiseTopics: [] });
    const low = getBrandBrain().confidenceScore;
    expect(low).toBeLessThan(before);
    const bumped = setBrandBrain({
      expertiseTopics: ["A", "B", "C", "D"],
    }).confidenceScore;
    expect(bumped).toBeGreaterThan(low);
  });

  it("caps confidence at 100", () => {
    const score = computeConfidence({
      name: "x",
      headline: "x",
      company: "x",
      bio: "a very long and complete bio that exceeds the length threshold easily",
      expertiseTopics: ["a", "b", "c", "d", "e", "f"],
      tone: { formality: 50, energy: 50, emoji: 50 },
      assets: [
        { id: "1", kind: "resume", name: "r", summary: "s", addedAt: "" },
        { id: "2", kind: "document", name: "d", summary: "s", addedAt: "" },
        { id: "3", kind: "past_post", name: "p", summary: "s", addedAt: "" },
        { id: "4", kind: "company", name: "c", summary: "s", addedAt: "" },
        { id: "5", kind: "profile", name: "pr", summary: "s", addedAt: "" },
      ],
      confidenceScore: 0,
      linkedinConnected: true,
    });
    expect(score).toBeLessThanOrEqual(100);
  });
});
