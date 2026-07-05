# PBOS Prototype — Design Spec

**Date:** 2026-07-05
**Product:** PBOS – Professional Brand Operating System (Volume 1 BRD)
**Goal:** A clickable web prototype demonstrating the core PBOS loop.

## Summary

PBOS is an AI "digital brand manager" that learns a professional's expertise,
voice, and goals, then creates/schedules/publishes LinkedIn content (MVP), backed
by a persistent **Brand Brain** knowledge base, with approval + autopilot modes,
analytics, and collaboration.

This prototype demonstrates the core loop:
**Capture → Brand Brain → AI Generate → Review/Schedule → Publish → Measure.**

## Decisions

- **AI engine:** Simulated/mocked, behind a swappable provider interface.
- **Data layer:** Next.js Route Handlers + in-memory singleton store, seeded with demo data.
- **Scope:** Onboarding + Brand Brain, AI Content Studio, Scheduling + Approval, Analytics.

## Stack

Next.js 15 (App Router) · TypeScript · Tailwind CSS · mobile-first ·
`recharts` (analytics) · `lucide-react` (icons). Hand-rolled minimal components.

## App Shell

Mobile-first bottom tab bar (Home · Studio · Schedule · Brain · Analytics);
collapses to a sidebar on desktop. One accent color, soft neutrals, rounded cards.

## Screens

1. **Onboarding wizard** — profile → simulated "Connect LinkedIn" → upload knowledge
   (resume/docs/past posts) → pick tone/voice. Produces Brand Brain, lands on dashboard.
2. **Brand Brain** — profile, expertise topics, tone profile (formality/energy/emoji),
   uploaded assets, **Brand Confidence Score**. Editable.
3. **Content Studio** — capture idea (text / simulated voice / image) → AI generates
   post draft + generated visual + tone/rewrite controls → save draft or schedule.
4. **Schedule** — queue + calendar with approval workflow
   (draft → pending → approved → published) and **Autopilot** toggle (auto-approves).
5. **Analytics** — KPI cards + charts: posting consistency, engagement growth,
   approval rate, autopilot adoption, Brand Confidence trend.

## Data Model (in-memory, seeded)

- `BrandBrain` — profile, headline, expertiseTopics[], tone{formality,energy,emoji},
  assets[], confidenceScore.
- `Post` — id, source(text|voice|image|doc), rawInput, generatedText, visual,
  status(draft|pending|approved|scheduled|published), scheduledAt, metrics, createdAt.
- `Analytics` — derived + seeded metrics/timeseries.
- `Settings` — autopilot mode, approvalRequired.

## API Routes

- `GET/PUT  /api/brand-brain`
- `POST     /api/generate` (idea → draft; calls mock AI)
- `GET/POST /api/posts`, `PATCH /api/posts/[id]` (status transitions, schedule)
- `GET      /api/analytics`
- `POST     /api/onboarding`
- `GET/PUT  /api/settings`

## AI Layer

`lib/ai/provider.ts` (interface) + `lib/ai/mockProvider.ts` — composes post text from
Brand Brain tone + idea (templated, realistic delay), produces a visual descriptor.
Swappable for a real LLM later.

## Testing

- Unit tests: mock AI provider output shape/tone; store status transitions.
- `tsc --noEmit` and `next build` must pass.

## Non-goals / Notes

- In-memory state resets on server restart (acceptable for prototype).
- No real LinkedIn/OAuth, no real DB, no real auth.
- Phase 2/3 BRD items (multi-platform, comment assistant, etc.) out of scope.
