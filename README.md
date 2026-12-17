# SpaceStudy

A 2D study app: a server-authoritative Pomodoro focus timer, per-user statistics, and a
personal astronaut/ship record. Phase 1–2 vertical slice.

This is an npm-workspaces TypeScript monorepo:

```
.
├─ packages/contracts   @spacestudy/contracts — shared Zod request/response schemas + error codes
├─ apps/api             @spacestudy/api       — Fastify REST API + background worker (one monolith)
├─ apps/web             @spacestudy/web       — Next.js 2D study UI (React 19, Phaser 3.90)
└─ scripts/             run.mjs + loadEnv.mjs — so Prisma/tsx see the root .env on any shell
```

## Prerequisites

- Node `>= 22`
- A hosted PostgreSQL database (e.g. Neon). The code does not require a local
  Postgres, Redis, or Docker at this stage.

## Setup

1. Copy the environment template and fill in real values (keep `.env` out of git):

   ```powershell
   Copy-Item .env.example .env
   ```

   The secrets are required to boot the API/worker. Generate the two token
   secrets with:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

2. Install workspace dependencies:

   ```powershell
   npm install
   ```

3. Generate the Prisma client (required before typecheck/build/test of the API):

   ```powershell
   npm run db:generate
   ```

4. Create/apply the database schema. For a managed host that already accepts a
   connection, either run the initial migration:

   ```powershell
   npm run db:migrate        # prisma migrate dev
   # or, for a hosted/remote database:
   npm run prisma:deploy     # npm run prisma:deploy -w @spacestudy/api
   ```

   The migration is hand-written SQL (`apps/api/prisma/migrations/...`); it keeps
   database-level guarantees the Prisma DSL cannot express — `citext` uniqueness,
   `CHECK` constraints, and the partial unique indexes that make "one open
   session per user" a database fact rather than a code assumption. Do not drop
   those constraints.

## Run

Start the REST API, the background worker, and the web app together:

```powershell
npm run dev            # contracts build + api + worker + web concurrently
```

Or individually:

```powershell
npm run dev:api        # API on :3001 (tsx watch src/main.ts)
npm run dev:worker      # background sweep + outbox drain (tsx watch src/worker.ts)
npm run dev:web         # Next.js on :3000
```

The API listens on `API_PORT` (default `3001`). Health check: `GET /healthz`.

The worker runs two duties on one timer: it settles overdue focus sessions
(sweep) and drains the transactional outbox into the statistics rollup. Both
paths share one settlement decision and an idempotent consumer, so a missed
tick or a lost event both converge on the same settled state.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Postgres connection string |
| `ACCESS_TOKEN_SECRET` | yes | HS256 JWT access-token signing key (≥16 chars) |
| `REFRESH_TOKEN_SECRET` | yes | HMAC key for refresh-token hashes (≥16 chars) |
| `WEB_ORIGIN` | no (default `http://localhost:3000`) | CORS allow-list + CSRF origin check + cookie flags |
| `API_ORIGIN` | no (default `http://localhost:3001`) | Web app proxy target for `/api/v1/*` rewrites |
| `API_PORT` | no (default `3001`) | REST port |
| `FOCUS_SWEEP_INTERVAL_MS` | no (default `1000`) | worker sweep cadence |
| `TRUST_PROXY` | no (default `0`) | Set to `1` behind a load balancer/VPN to read real client IP from `X-Forwarded-For` |
| `REDIS_URL` | no | unused until the Phase 3 real-time gateway |

## Test

```powershell
npm test             # build contracts, run api + web test suites
npm run test -w @spacestudy/api   # api suite only (vitest)
```

The API suite runs unit/integration tests against an in-memory Prisma test
double (`apps/api/test/fakePrisma.ts`), so it passes without a live database.
It covers auth (register/login/refresh-rotation/family-reuse-detection/logout),
focus (server-authoritative timers, CAS version checks, idempotent completion,
sweep + lazy settlement, concurrency), statistics (idempotent rollup, local-date
boundaries, streaks, keyset pagination), the outbox (at-least-once delivery),
and the HTTP surface (auth, validation, cookies, rate limits).

> Integration tests that require a real `DATABASE_URL` are gated and skipped
> when no database is configured — they are not counted as passing.

## Typecheck & build

```powershell
npm run typecheck    # build contracts, then tsc for api + web
```

## Status

**Implemented and verified:**
- Auth: register/login/logout, JWT access tokens, rotating refresh tokens with
  token-family reuse detection, HMAC-stored refresh hashes, secure httpOnly
  cookies. (service + HTTP tests green)
- Focus: start/pause/resume/end, server-authoritative timer, idempotency,
  optimistic-concurrency CAS, one-open-session, lazy + worker settlement,
  transactional outbox. (service + HTTP tests green)
- Statistics: idempotent daily rollup, local-date and streak math, keyset
  history. (service tests green)
- Astronaut: get + patch appearance settings. (route + service tests green)
- Spaceship: get + patch customization + unlocks. (route + service tests green)
- Worker: sweep + outbox drain with graceful shutdown.
- Infra: app factory, main entrypoint, env validation, error handling, rate
  limits (per-IP login, per-account login, per-user REST), health check.
  Prisma schema + hand-written migrations validated. TypeScript (contracts + api + web)
  clean; all tests pass.

**Implemented but not yet verified against a live DB:**
- Running `prisma migrate deploy` and the DB-gated integration tests (needs a
  real `DATABASE_URL`). The schema is structurally valid and the migration SQL
  is present, but no migration has been executed on a live database here.

**Not implemented:**
- Phase 3 real-time features (multiplayer movement, WebRTC voice, rooms), and
  their Redis-backed shared state.
- Safety (blocks, reports, moderation) — planned for Phase 3.
- Game layer: maintenance tasks, Easter eggs, mini-games, achievements, leaderboards.
- Observability (OpenTelemetry, error tracking), security headers (CSP/HSTS),
  data export and deletion, and the age-gating legal review.
