# PBOS Prototype Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A clickable, mobile-first Next.js web prototype of PBOS demonstrating Capture → Brand Brain → AI Generate → Review/Schedule → Publish → Measure.

**Architecture:** Next.js 15 App Router + TypeScript + Tailwind. In-memory singleton store behind Route Handlers, seeded with demo data. Simulated AI behind a swappable provider interface. Client components fetch the API.

**Tech Stack:** Next.js 15, TypeScript, Tailwind CSS, recharts, lucide-react, vitest (unit tests for core logic).

## Global Constraints

- TypeScript strict mode; `tsc --noEmit` and `next build` must pass.
- Mobile-first: primary layout is a bottom tab bar; sidebar on `md+`.
- No external network/API calls at runtime — AI is simulated.
- One accent color (violet/indigo), soft neutrals, rounded cards, minimal UI.
- In-memory state; seeded so every screen is populated on first load.

---

## File Structure

- `lib/types.ts` — shared domain types.
- `lib/store.ts` — in-memory singleton store + seed data + status transitions.
- `lib/ai/provider.ts` — `AIProvider` interface.
- `lib/ai/mockProvider.ts` — simulated generation.
- `lib/api.ts` — client fetch helpers.
- `app/api/**/route.ts` — route handlers.
- `app/(app)/layout.tsx` + `components/AppShell.tsx`, `components/NavBar.tsx` — shell/nav.
- `app/(app)/page.tsx` — home dashboard.
- `app/(app)/studio/page.tsx`, `schedule/page.tsx`, `brain/page.tsx`, `analytics/page.tsx`.
- `app/onboarding/page.tsx` — wizard.
- `components/ui/*` — Card, Button, Badge, Slider, etc.

---

### Task 1: Scaffold Next.js app

**Files:** create project files, `package.json`, `tailwind.config`, `app/globals.css`.

- [ ] Create Next.js 15 TS app (App Router, Tailwind) in repo root.
- [ ] Add deps: `recharts`, `lucide-react`, `vitest`, `@testing-library/*` (dev).
- [ ] Configure Tailwind theme tokens (accent, radius, neutrals).
- [ ] Verify `npm run build` passes on the starter.
- [ ] Commit.

### Task 2: Domain types (`lib/types.ts`)

**Produces:** `BrandBrain`, `ToneProfile`, `Asset`, `Post`, `PostStatus`, `PostSource`, `Analytics`, `Settings`, `GenerateRequest`, `GeneratedDraft`.

- [ ] Define all interfaces per spec data model.
- [ ] Commit.

### Task 3: Mock AI provider (`lib/ai/`) — TDD

**Interfaces:** `AIProvider.generatePost(req: GenerateRequest): Promise<GeneratedDraft>`; `GeneratedDraft { text: string; hashtags: string[]; visual: VisualSpec }`.

- [ ] Write failing vitest: given a tone + idea, `generatePost` returns non-empty text, ≥1 hashtag, a visual spec, and reflects emoji setting.
- [ ] Run — fails.
- [ ] Implement `mockProvider` (templated composition from tone + idea; deterministic; small delay optional/skipped in tests).
- [ ] Run — passes.
- [ ] Commit.

### Task 4: Store (`lib/store.ts`) — TDD

**Produces:** `getBrandBrain/setBrandBrain`, `listPosts/getPost/createPost/updatePost`, `transition(postId, next)`, `getSettings/setSettings`, `getAnalytics`, seeded state.

- [ ] Write failing vitest for status transition rules (draft→pending→approved→scheduled→published; invalid transitions rejected) and autopilot auto-approve.
- [ ] Run — fails.
- [ ] Implement store singleton + seed data (a Brand Brain, ~6 posts across statuses, analytics timeseries).
- [ ] Run — passes.
- [ ] Commit.

### Task 5: API route handlers

**Files:** `app/api/brand-brain/route.ts`, `api/generate/route.ts`, `api/posts/route.ts`, `api/posts/[id]/route.ts`, `api/analytics/route.ts`, `api/onboarding/route.ts`, `api/settings/route.ts`.

- [ ] Implement each handler delegating to store / mockProvider.
- [ ] Manually curl `/api/analytics` returns seeded JSON.
- [ ] Commit.

### Task 6: UI primitives + AppShell + nav

**Files:** `components/ui/*`, `components/AppShell.tsx`, `components/NavBar.tsx`, `app/(app)/layout.tsx`.

- [ ] Build Card, Button, Badge, Slider, StatCard, PostCard primitives.
- [ ] Build bottom tab bar (mobile) + sidebar (desktop) with 5 nav items.
- [ ] Commit.

### Task 7: Home dashboard (`app/(app)/page.tsx`)

- [ ] Greeting, Brand Confidence Score, quick actions (New post → Studio), pending-approval count, mini analytics sparkline, next scheduled post.
- [ ] Commit.

### Task 8: Content Studio (`studio/page.tsx`)

- [ ] Idea capture (text; simulated voice button that fills sample transcript; image upload preview).
- [ ] Generate → calls `/api/generate`; show draft text + rendered visual (CSS gradient poster with headline overlay); tone chips + Rewrite; Save draft / Schedule.
- [ ] Commit.

### Task 9: Schedule (`schedule/page.tsx`)

- [ ] Queue list grouped by status + simple week calendar; approve/reject actions; Autopilot toggle (PUT /api/settings) that auto-approves pending.
- [ ] Commit.

### Task 10: Brand Brain (`brain/page.tsx`)

- [ ] Profile + headline (editable), expertise topics (add/remove chips), tone sliders (formality/energy/emoji), assets list, Brand Confidence Score with contributing factors.
- [ ] Commit.

### Task 11: Analytics (`analytics/page.tsx`)

- [ ] KPI cards + recharts: posting-consistency bar, engagement-growth line, approval-rate + autopilot-adoption, Brand Confidence trend.
- [ ] Commit.

### Task 12: Onboarding wizard (`app/onboarding/page.tsx`)

- [ ] 4 steps (profile → connect LinkedIn simulated → upload knowledge → tone). Persists via `/api/onboarding`, routes to `/`.
- [ ] Root `app/page.tsx` (or redirect) sends first-time users to onboarding.
- [ ] Commit.

### Task 13: Polish + final verification

- [ ] Seed/empty states, loading states, responsive check.
- [ ] `tsc --noEmit`, `vitest run`, `next build` all pass.
- [ ] README with run instructions. Commit.

## Self-Review

- **Spec coverage:** Onboarding+Brain (T10,T12), Studio (T3,T8), Schedule/approval/autopilot (T4,T9), Analytics (T11), AI layer (T3), API (T5), shell (T6). Covered.
- **Placeholders:** none — tasks reference concrete files/behaviors.
- **Type consistency:** `generatePost`/`GeneratedDraft`/`transition` names used consistently across T3–T9.
