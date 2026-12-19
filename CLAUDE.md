update on github after every major change 

SpaceStudy

Tagline: Focus Together. Achieve More.

SpaceStudy is a website where studying happens inside an interactive 2D spaceship game. Users control an astronaut, walk around their spaceship, run Pomodoro focus sessions, earn rewards for real study time, and eventually study with friends in shared ships.

It must feel like a real game, NOT a productivity dashboard with a space background. The game supports studying; it must never distract from it.

Fixed constraints (do not change)
Next.js 15 (App Router) + React 19. No framework migration.
Phaser 2D for the game canvas. Do not replace it with a pure React game. Load Phaser on the client only (no SSR), and only on the focus room page.
Heroicons for icons.
Existing components: Card, Button, Modal, Toast, Progress, Avatar, Input, Badge. Reuse them.
PostgreSQL (Prisma) for persistence. Backend: Fastify REST routes.
Keep the dark space theme. No light-mode redesign.
Keep game rendering (Phaser), app UI (React) and backend responsibilities separate.
Routes

Existing: login, register, dashboard, focus (hosts the game room), stats, profile, settings, spaceship. There is no separate /play. A lightweight public landing page at / with an "Enter your ship" button is still to do.

Characters and art
Original chibi astronaut: rounded body, bubble helmet showing the user's chosen avatar face, visible arms and boots, name tag.
Do NOT copy characters, silhouettes or assets from any existing game.
All art is placeholder until real art is added. Keep each asset in its own file so it can be swapped with no code changes.
Product rules
The astronaut is controllable (WASD, E to interact) and explores the ship.
The ship contains meaningful interactive objects (desk, command panel, sofa, globe).
Focus time is validated by the server. Never trust the browser clock. The timer is computed from a stored end timestamp so it stays correct in background tabs.
Customization (walls, floors, desks, chairs, lighting, window views) is earned only through validated focus time.
Mini-games are short (about 5 minutes) and unlocked by studying. They never interrupt a focus session.
While a session runs, lock movement and fade the HUD. Always give a clear way to pause or stand up.
Multiplayer means studying together, not just showing who is online. Voice is optional and consent-based, and comes last.
Architecture principles

Design for concurrency, idempotency and persistence. Redis is not needed for now.

Current status
Done and tested (78 api + 4 web tests pass; 6 real-Postgres integration tests run in CI): monorepo (apps/web, apps/api, worker, shared contracts), Prisma schema + migrations, auth, server-authoritative focus timer (pause/extend/end with optimistic versioning), outbox + worker sweeper, stats and streaks, CI.
Written but never run in a browser: login/register, dashboard, focus page, stats, profile, settings, spaceship customization pages, design-system components, a basic Phaser room scene.
Unverified: whether the Phaser room has WASD movement and E-to-interact at the desk. Inspect before assuming.
Not built: mockup-quality room art and HUD (target: apps/web/references/focus-room-reference.webp), astronaut characters with avatar faces, multiplayer (Socket.IO, Redis), friends, mini-games, voice, leaderboards, landing page.
Decisions: Fastify stays (no NestJS). Phaser is the final game engine, not a placeholder (no R3F/3D). Redis waits until multiplayer.
Local dev: Windows, portable Postgres 18, .env is gitignored. Never commit .env or .review_doc.txt.
How to work
Inspect the repo first. Check existing components, the DB schema and API contracts. Do not rebuild working features, and do not assume a planned feature exists.
Implement only what I ask in this turn. For anything non-trivial, show a plan before coding.
Build incrementally, write meaningful tests, and verify real database behaviour.
After coding, run the typecheck and tell me how to test each feature.
Commit and push to GitHub after each major change.
Priority order: solo study vertical slice, then customization, then multiplayer, then mini-games and voice.

For any game-development task, load the `router` skill first and follow the skill it points to.
