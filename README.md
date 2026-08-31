# PBOS — Professional Brand Operating System (Prototype)

An AI "digital brand manager" prototype. PBOS learns a professional's expertise,
voice, and goals, then helps create, schedule, and publish authentic LinkedIn
content — backed by a persistent **Brand Brain** knowledge base, with approval
and autopilot modes, analytics, and a mobile-first, AI-first interface.

This is a **clickable prototype** built from the Volume 1 BRD. AI generation is
**simulated** (deterministic, offline) behind a swappable provider interface, and
data lives in an **in-memory store** seeded with demo content.

## Quick start

```bash
npm install
npm run dev
# open http://localhost:3000
```

Copy `.env.example` to `.env.local` and add API keys to enable live generation.
Without keys the app runs fully simulated — every screen still works.

For a **free** setup: a Gemini key for copy plus Cloudflare Workers AI
credentials for visuals. Note that Gemini *image* generation has no free quota,
so Cloudflare handles the visuals.

Other scripts:

```bash
npm run build       # production build
npm run test        # unit tests (mock AI + store transitions)
npm run typecheck   # tsc --noEmit
```

## The core loop

**Capture → Brand Brain → AI Generate → Review/Schedule → Publish → Measure**

## Auto post generation (occasion + interest based)

Beyond free-writing, the Studio's **For You** tab suggests posts for what's coming
up — a curated calendar of **national days, festivals, industry events, and
awareness days** (Independence Day, Diwali, AI Appreciation Day, …), filterable by
category. Pick any occasion and PBOS generates a personalized post that weaves the
occasion together with your tone and expertise topics.

Every post can be generated in **four formats**: Post with Image, Text-Only Post,
Image-Only Post, or Post with Video (rendered as a simulated video card with a
play button and clip length).

## Screens

| Route         | What it does |
|---------------|--------------|
| `/`           | Dashboard — brand confidence, quick create, approvals, next up |
| `/studio`     | Content Studio — **Compose** (free-write) + **For You** (auto-suggest posts for upcoming occasions/events); pick a format, generate post + visual, rewrite, save/schedule |
| `/schedule`   | Queue + week calendar, approval workflow, **Autopilot** toggle |
| `/brain`      | Brand Brain — profile, expertise topics, voice/tone sliders, knowledge assets, confidence score |
| `/analytics`  | KPIs + charts (engagement, consistency, confidence trend, pipeline) |
| `/onboarding` | 4-step setup wizard (profile → connect → knowledge → voice) |

## Architecture

- **Next.js 16 (App Router) + TypeScript + Tailwind** — mobile-first (bottom tab
  bar on mobile, sidebar on desktop).
- **In-memory store** (`lib/store.ts`) behind Next.js Route Handlers (`app/api/*`),
  seeded so every screen is populated on first load. State resets on server restart.
- **AI generation** (`lib/ai/`) — an `AIProvider` composed from two swappable
  layers, both grounded in the Brand Brain and returning schema-validated JSON:

  | Layer | Providers | Free tier |
  |---|---|---|
  | Copy | Claude `claude-opus-5`, Gemini `gemini-3-flash-preview` | Gemini text: yes |
  | Visuals | Cloudflare `flux-1-schnell`, Gemini `gemini-3.1-flash-image` | Cloudflare: ~57/day |

  Pick the engine in-app under **Brand Brain → AI engine**; options without a
  server-side key are shown disabled. Each layer falls back independently to a
  deterministic simulated provider, so the app runs fully offline with no keys,
  and every draft reports which backend produced it. Images are written to
  `public/generated/`.
- **Visuals** are rendered as CSS "posters" (`components/Poster.tsx`) — the
  prototype's stand-in for AI image generation.

## Notes & scope

- No real LinkedIn/OAuth, database, or authentication — all simulated.
- Video posts get a real AI-generated still as their poster frame; the play
  button and clip length remain simulated. No video model is called.
- Phase 2/3 BRD items (multi-platform, comment assistant, newsletters, reputation
  monitoring) are out of scope for this prototype.

Design spec: `docs/superpowers/specs/2026-07-05-pbos-prototype-design.md`
Implementation plan: `docs/superpowers/plans/2026-07-05-pbos-prototype.md`
