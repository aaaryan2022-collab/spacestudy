# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Primary:** Students studying for exams (high school/college) who need structured, accountable focus sessions.

**Primary:** People with ADHD or executive-function challenges who benefit from external structure, gamified progression, and a non-cheatable timer.

**Secondary:** Remote knowledge workers doing deep work who want a Pomodoro-style tool with progression and cosmetic rewards.

## Product Purpose

SpaceStudy is a gamified focus app where the timer is **server-authoritative** (you can't cheat it) and real focus minutes unlock cosmetic upgrades for a personal 2D spaceship room. The core loop: pick a session → work in a Phaser-rendered spaceship pod → earn focus minutes → unlock wall colors, floors, desks, chairs, lighting, and window views.

Success means: users complete more focus sessions, stay in sessions longer, and return daily because the progression (spaceship customization) feels earned and visible.

## Positioning

The meaningfully different claim: **a focus timer you cannot cheat, wrapped in a spaceship you build with real focus time.** Neighboring products (Forest, Focus Keeper, plain Pomodoro timers) are client-side and trivially bypassable; SpaceStudy's timer is settled by the server, and the spaceship customization is a progression system that only advances when the server confirms you actually focused. The planned multiplayer/social layer (shared rooms, accountability) will deepen this moat.

## Operating Context

- Solo focus sessions at a desk (desktop browser).
- Typical session: 25–90 minutes focus, optional 5–30 min break.
- User opens the dashboard, starts a session, works in the game view (full-screen Phaser canvas with HUD), ends or completes the session, sees stats and unlocks.
- Data persists in Postgres; auth via JWT; all timer mutations go through the Fastify API.
- CI/CD via GitHub Actions; deployed as a Node.js service + Postgres.

## Capabilities and Constraints

**Confirmed functionality:**
- Register/login with email + password (argon2id hashed).
- Start/pause/extend/end focus sessions with server-enforced rules (min 5 min, max 120 min; max 15 min pause).
- One active solo session per user (enforced by DB partial unique index).
- Idempotent session start (full unique index on `user_id, idempotency_key`).
- Stats rollups: focus time, sessions completed, current/longest streak — daily/weekly/monthly/all-time.
- Spaceship page: 3 room tiers (Starter Pod, Commander Bridge, Explorer Class) with per-tier customization options (wall colors, floor types, desk styles, chair types, lighting, window views).
- Game view: Phaser 2D scene rendering the current room + HUD timer.
- Design system: Card, Button, Modal, Toast, Badge, Avatar, CircularProgress, Input, Sidebar, Header — all using Heroicons.

**Technical constraints:**
- Stack is fixed: Next.js 15 (App Router) + React 19 + TypeScript, Phaser 3 for the game canvas, Heroicons for iconography.
- API: Fastify 5 + Prisma 6 + hand-written SQL migrations for DB guarantees Prisma can't express.
- Database: Postgres 15 (citext email, CHECK constraints, partial + full unique indexes, transactional outbox).
- Dark space theme only (no light mode).
- No framework changes; no replacement of Phaser canvas with pure React.

**Explicitly undecided:**
- Multiplayer/social features (shared rooms, friends, leaderboards, notifications) — scoped to Phase 3+.
- 3D room view — scoped to Phase 3+.
- Production hardening (CSP/HSTS, observability, Sentry) — not yet done.

## Brand Commitments

- Name: SpaceStudy (fixed).
- Voice: encouraging, slightly playful ("Welcome back, [name]! 🚀"), space-themed but not childish.
- Visual identity: dark space aesthetic (deep blues/purples, neon accents), spaceship pod metaphor.
- Heroicons outline set for all iconography.
- Existing design system components are the component vocabulary.

**Pinned visual reference (game room):** `references/focus-room-reference.webp` — a top-down cartoon spaceship interior with a glowing holographic globe on a circular platform, other players present (social rooms), a top-left profile card (avatar, name, level, XP bar), top-right HUD (gem/star currency, online-friends count, settings), a right-side Focus Timer panel with a green "Start Study" button, a bottom-left "Current Room / players / Leave" card, and a bottom-right minimap + "Press E to interact". This is the target look for the Phase 3 multiplayer focus room; the current Phaser 2D room is the incumbent to grow toward. Honor its art direction (cartoon, dark interior, glowing accents, friendly characters).

## Evidence on Hand

- Working dashboard with stat cards, streak visualization, session history.
- Focus page with live server-synced countdown, pause/extend/stop controls.
- Stats page with range selector (day/week/month/all-time).
- Spaceship page with 3 unlockable tiers and customization options.
- Game view (Phaser) rendering room + HUD.
- 82 passing tests (78 API, 4 web); typecheck clean.
- CI pipeline: install → build → typecheck → unit tests → DB migrations → integration tests against real Postgres.

## Product Principles

1. **The timer cannot be cheated.** Server authority is the product's core truth; every design decision must preserve or reinforce this.
2. **Progression is earned, not granted.** Every cosmetic unlock represents real focus minutes confirmed by the server.
3. **Solo first, social later.** The single-player loop must be complete and delightful before multiplayer adds accountability.
4. **Calm, not noisy.** Dark space theme, minimal chrome in the game view, purposeful motion only — the UI gets out of the way during focus.
5. **Consistency over novelty.** The design system (Heroicons, Card/Button/Modal/Toast, Phaser canvas) is the vocabulary; new surfaces reuse it rather than inventing one-off styles.

## Accessibility & Inclusion

- Target: WCAG 2.1 AA for all non-canvas surfaces (dashboard, settings, spaceship, stats).
- Phaser canvas (game view) is exempt from full WCAG but must expose timer state to assistive tech via the React HUD overlay.
- Color contrast meets AA in dark theme; no color-only signaling.
- Keyboard-navigable on all React surfaces; focus visible outlines.
- Reduced-motion respected for transitions/animations.