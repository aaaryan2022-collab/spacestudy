import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { FastifyInstance } from "fastify";

import { buildApp } from "../src/app";
import { asPrismaClient, FakePrisma } from "./fakePrisma";
import { createLimiters } from "../src/lib/rateLimit";

/**
 * Boots the real Fastify stack (cookies, CORS, error handler, rate limits,
 * routes) but swaps the Prisma client for a fresh in-memory fake per test, so
 * the HTTP surface is exercised without a database and without state leaking
 * between cases.
 */

const REGISTER = {
  email: "captain@spacestudy.dev",
  username: "captain",
  password: "correct-horse-battery-9",
  timezone: "UTC",
};

let app: FastifyInstance;

beforeEach(async () => {
  ({ app } = await buildApp(asPrismaClient(new FakePrisma())));
  await app.ready();
});

afterEach(async () => {
  await app.close();
});

async function register(): Promise<{ token: string; userId: string }> {
  const res = await app.inject({
    method: "POST",
    url: "/api/v1/auth/register",
    payload: REGISTER,
  });
  const body = res.json() as { data: { accessToken: string; user: { id: string } } };
  return { token: body.data.accessToken, userId: body.data.user.id };
}

function auth(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}` };
}

describe("health + auth requirements", () => {
  it("GET /healthz is open and reports ok", async () => {
    const res = await app.inject({ method: "GET", url: "/healthz" });
    expect(res.statusCode).toBe(200);
    expect(res.json().ok).toBe(true);
  });

  it("protected routes return 401 without a session", async () => {
    for (const url of [
      "/api/v1/auth/me",
      "/api/v1/users/me",
      "/api/v1/focus/active",
      "/api/v1/stats/summary",
    ]) {
      const res = await app.inject({ method: "GET", url });
      expect(res.statusCode).toBe(401);
      expect(res.json().error.code).toBe("UNAUTHENTICATED");
    }
  });

  it("a protected route resolves with a fresh session token", async () => {
    const { token, userId } = await register();
    const res = await app.inject({ method: "GET", url: "/api/v1/auth/me", headers: auth(token) });
    expect(res.statusCode).toBe(200);
    expect(res.json().data.id).toBe(userId);
  });

  it("a garbage Bearer token is 401, not 500", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: auth("not-a-real-jwt"),
    });
    expect(res.statusCode).toBe(401);
  });
});

describe("validation + status codes", () => {
  it("a malformed register body is 400 VALIDATION_FAILED", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: { email: "not-an-email", username: "x", password: "short", timezone: "UTC" },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe("VALIDATION_FAILED");
  });

  it("a duplicate register is 409 EMAIL_TAKEN", async () => {
    await register();
    const res = await app.inject({ method: "POST", url: "/api/v1/auth/register", payload: REGISTER });
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe("EMAIL_TAKEN");
  });

  it("wrong credentials are 401 INVALID_CREDENTIALS", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { identifier: "captain", password: "wrong-password" },
    });
    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe("INVALID_CREDENTIALS");
  });

  it("a focus start without the Idempotency-Key header is 400", async () => {
    const { token } = await register();
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/focus/start",
      headers: auth(token),
      payload: { focusMinutes: 25, breakMinutes: 5, roomId: null },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe("VALIDATION_FAILED");
  });

  it("an out-of-range focus duration is 400", async () => {
    const { token } = await register();
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/focus/start",
      headers: { ...auth(token), "idempotency-key": "key-12345" },
      payload: { focusMinutes: 7, breakMinutes: 5, roomId: null }, // 7 is not a legal option
    });
    expect(res.statusCode).toBe(400);
  });

  it("a stats summary with a bad range is 400", async () => {
    const { token } = await register();
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/stats/summary?range=decade",
      headers: auth(token),
    });
    expect(res.statusCode).toBe(400);
  });
});

describe("focus flow over HTTP", () => {
  it("start -> active -> pause -> resume -> end", async () => {
    const { token } = await register();
    const start = await app.inject({
      method: "POST",
      url: "/api/v1/focus/start",
      headers: { ...auth(token), "idempotency-key": "flow-00001" },
      payload: { focusMinutes: 25, breakMinutes: 5, roomId: null },
    });
    expect(start.statusCode).toBe(200);
    const session = start.json().data;
    expect(session.status).toBe("running");

    const active = await app.inject({
      method: "GET",
      url: "/api/v1/focus/active",
      headers: auth(token),
    });
    expect(active.json().data.session.id).toBe(session.id);

    const paused = await app.inject({
      method: "POST",
      url: `/api/v1/focus/${session.id}/pause`,
      headers: auth(token),
      payload: { version: 0 },
    });
    expect(paused.statusCode).toBe(200);
    expect(paused.json().data.status).toBe("paused");

    const resumed = await app.inject({
      method: "POST",
      url: `/api/v1/focus/${session.id}/resume`,
      headers: auth(token),
      payload: { version: 1 },
    });
    expect(resumed.json().data.status).toBe("running");

    const ended = await app.inject({
      method: "POST",
      url: `/api/v1/focus/${session.id}/end`,
      headers: auth(token),
      payload: { version: 2 },
    });
    expect(ended.json().data.status).toBe("cancelled");
  });

  it("a stale pause version is 409 CONFLICT", async () => {
    const { token } = await register();
    const start = await app.inject({
      method: "POST",
      url: "/api/v1/focus/start",
      headers: { ...auth(token), "idempotency-key": "flow-00002" },
      payload: { focusMinutes: 25, breakMinutes: 5, roomId: null },
    });
    const session = start.json().data;
    const res = await app.inject({
      method: "POST",
      url: `/api/v1/focus/${session.id}/pause`,
      headers: auth(token),
      payload: { version: 99 }, // never this version
    });
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe("CONFLICT");
  });

  it("a focus mutation missing version is 400", async () => {
    const { token } = await register();
    const start = await app.inject({
      method: "POST",
      url: "/api/v1/focus/start",
      headers: { ...auth(token), "idempotency-key": "flow-00003" },
      payload: { focusMinutes: 25, breakMinutes: 5, roomId: null },
    });
    const session = start.json().data;
    const res = await app.inject({
      method: "POST",
      url: `/api/v1/focus/${session.id}/pause`,
      headers: auth(token),
      payload: {},
    });
    expect(res.statusCode).toBe(400);
  });
});

describe("auth cookie lifecycle", () => {
  it("login sets an httpOnly refresh cookie and omits the refresh token from the body", async () => {
    await register();
    const login = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { identifier: "captain", password: REGISTER.password },
    });
    expect(login.statusCode).toBe(200);
    const body = login.json() as { data: Record<string, unknown> };
    // The refresh token must NOT be echoed to the page.
    expect(body.data.refreshToken).toBeUndefined();
    const rawCookies = login.headers["set-cookie"];
    const setCookies = Array.isArray(rawCookies) ? rawCookies.join(";") : String(rawCookies ?? "");
    expect(setCookies).toContain("ss_refresh");
    expect(setCookies.toLowerCase()).toContain("httponly");
  });

  it("logout clears both auth cookies", async () => {
    const { token } = await register();
    const res = await app.inject({ method: "POST", url: "/api/v1/auth/logout", headers: auth(token) });
    expect(res.statusCode).toBe(200);
    const setCookies = String(res.headers["set-cookie"] ?? "");
    expect(setCookies).toContain("ss_access");
    expect(setCookies).toContain("ss_refresh");
  });
});

describe("rate limiting", () => {
  it("exceeds login budget (per IP) and returns 429 RATE_LIMITED", async () => {
    // Create fresh limiters for this test
    const testLimiters = createLimiters();
    const fakeApp = await buildApp(asPrismaClient(new FakePrisma()), testLimiters);
    await fakeApp.app.ready();
    try {
      // Login limiter is 20 requests per 15 min per IP.
      // Use different identifiers to avoid hitting the accountLimiter (5 per account).
      for (let i = 0; i < 21; i++) {
        const res = await fakeApp.app.inject({
          method: "POST",
          url: "/api/v1/auth/login",
          payload: { identifier: `user${i}`, password: "wrong" },
        });
        if (i === 20) {
          expect(res.statusCode).toBe(429);
          expect(res.json().error.code).toBe("RATE_LIMITED");
        } else {
          expect(res.statusCode).not.toBe(429);
        }
      }
    } finally {
      await fakeApp.app.close();
    }
  });

  it("exceeds account login budget (per account) and returns 429 RATE_LIMITED", async () => {
    const testLimiters = createLimiters();
    const fakeApp = await buildApp(asPrismaClient(new FakePrisma()), testLimiters);
    await fakeApp.app.ready();
    try {
      // Account limiter is 5 requests per 15 min per account identifier.
      // Use the same identifier from the same IP to hit the accountLimiter.
      for (let i = 0; i < 6; i++) {
        const res = await fakeApp.app.inject({
          method: "POST",
          url: "/api/v1/auth/login",
          payload: { identifier: "captain", password: "wrong" },
        });
        if (i === 5) {
          expect(res.statusCode).toBe(429);
          expect(res.json().error.code).toBe("RATE_LIMITED");
        } else {
          expect(res.statusCode).not.toBe(429);
        }
      }
    } finally {
      await fakeApp.app.close();
    }
  });

  it("exceeds REST budget and returns 429 RATE_LIMITED", async () => {
    const testLimiters = createLimiters();
    const fakeApp = await buildApp(asPrismaClient(new FakePrisma()), testLimiters);
    await fakeApp.app.ready();
    try {
      // Register a user first (this uses IP-based REST budget, separate from authenticated budget)
      const reg = await fakeApp.app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        payload: { email: "test@test.com", username: "testuser", password: "password123", timezone: "UTC" },
      });
      const body = reg.json() as { data: { accessToken: string } };
      const token = body.data.accessToken;

      // REST limiter is 120 requests per minute keyed on user.id for authenticated requests.
      // Make 120 authenticated requests, the 121st should be 429.
      for (let i = 0; i < 120; i++) {
        const res = await fakeApp.app.inject({
          method: "GET",
          url: "/api/v1/auth/me",
          headers: { authorization: `Bearer ${token}` },
        });
        expect(res.statusCode).not.toBe(429);
      }
      const res = await fakeApp.app.inject({
        method: "GET",
        url: "/api/v1/auth/me",
        headers: { authorization: `Bearer ${token}` },
      });
      expect(res.statusCode).toBe(429);
      expect(res.json().error.code).toBe("RATE_LIMITED");
    } finally {
      await fakeApp.app.close();
    }
  });

  it("rate limit buckets are isolated by IP (different IPs get separate login budgets)", async () => {
    const testLimiters = createLimiters();
    const fakeApp = await buildApp(asPrismaClient(new FakePrisma()), testLimiters);
    await fakeApp.app.ready();
    try {
      // Exhaust login budget from IP 1 (per-IP loginLimiter)
      // Use different identifiers to avoid hitting accountLimiter
      for (let i = 0; i < 20; i++) {
        await fakeApp.app.inject({
          method: "POST",
          url: "/api/v1/auth/login",
          payload: { identifier: `user${i}`, password: "wrong" },
        });
      }
      const res1 = await fakeApp.app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: { identifier: "user20", password: "wrong" },
      });
      expect(res1.statusCode).toBe(429);

      // Same request from a different IP should NOT be rate limited by loginLimiter
      // (the test runner uses different IPs via the `remoteAddress` option)
      const res2 = await fakeApp.app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: { identifier: "user21", password: "wrong" },
        remoteAddress: "10.0.0.2", // Different IP
      });
      expect(res2.statusCode).not.toBe(429);
    } finally {
      await fakeApp.app.close();
    }
  }, 10000);

  it("account login budget is shared across IPs (same account from different IPs shares limit)", async () => {
    const testLimiters = createLimiters();
    const fakeApp = await buildApp(asPrismaClient(new FakePrisma()), testLimiters);
    await fakeApp.app.ready();
    try {
      // Make 5 attempts from IP 1 for the same account
      for (let i = 0; i < 5; i++) {
        const res = await fakeApp.app.inject({
          method: "POST",
          url: "/api/v1/auth/login",
          payload: { identifier: "sharedaccount", password: "wrong" },
        });
        expect(res.statusCode).not.toBe(429);
      }

      // 6th attempt from a DIFFERENT IP for the same account should be rate limited
      // because accountLimiter is keyed on identifier, not IP
      const res = await fakeApp.app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: { identifier: "sharedaccount", password: "wrong" },
        remoteAddress: "10.0.0.2", // Different IP
      });
      expect(res.statusCode).toBe(429);
      expect(res.json().error.code).toBe("RATE_LIMITED");
    } finally {
      await fakeApp.app.close();
    }
  });
});

describe("CSRF / Origin guard", () => {
  it("blocks a cross-origin POST with ambient cookie auth", async () => {
    const fakeApp = await buildApp(asPrismaClient(new FakePrisma()));
    await fakeApp.app.ready();
    try {
      // First, register to get cookies
      const reg = await fakeApp.app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        payload: REGISTER,
      });
      const cookies = reg.headers["set-cookie"];

      // Now attempt a state-changing request with an evil Origin
      const res = await fakeApp.app.inject({
        method: "POST",
        url: "/api/v1/auth/logout",
        headers: {
          cookie: Array.isArray(cookies) ? cookies.join(";") : String(cookies ?? ""),
          origin: "https://evil.example.com",
        },
      });
      expect(res.statusCode).toBe(403);
      expect(res.json().error.code).toBe("FORBIDDEN");
    } finally {
      await fakeApp.app.close();
    }
  });

  it("allows same-origin POST with ambient cookie auth", async () => {
    const fakeApp = await buildApp(asPrismaClient(new FakePrisma()));
    await fakeApp.app.ready();
    try {
      const reg = await fakeApp.app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        payload: REGISTER,
      });
      const cookies = reg.headers["set-cookie"];

      // Same origin should succeed
      const res = await fakeApp.app.inject({
        method: "POST",
        url: "/api/v1/auth/logout",
        headers: {
          cookie: Array.isArray(cookies) ? cookies.join(";") : String(cookies ?? ""),
          origin: "http://localhost:3000", // WEB_ORIGIN in test env
        },
      });
      expect(res.statusCode).toBe(200);
    } finally {
      await fakeApp.app.close();
    }
  });

  it("allows cross-origin POST with explicit Bearer token (not ambient)", async () => {
    const testLimiters = createLimiters();
    const fakeApp = await buildApp(asPrismaClient(new FakePrisma()), testLimiters);
    await fakeApp.app.ready();
    try {
      // Register within this test app
      const reg = await fakeApp.app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        payload: { email: "test2@test.com", username: "testuser2", password: "password123", timezone: "UTC" },
      });
      const body = reg.json() as { data: { accessToken: string } };
      const token = body.data.accessToken;

      // Cross-origin with Authorization header should work (Bearer is not ambient)
      const res = await fakeApp.app.inject({
        method: "POST",
        url: "/api/v1/auth/logout",
        headers: {
          authorization: `Bearer ${token}`,
          origin: "https://evil.example.com",
        },
      });
      expect(res.statusCode).toBe(200);
    } finally {
      await fakeApp.app.close();
    }
  });

  it("allows GET requests regardless of Origin", async () => {
    const testLimiters = createLimiters();
    const fakeApp = await buildApp(asPrismaClient(new FakePrisma()), testLimiters);
    await fakeApp.app.ready();
    try {
      // Register within this test app
      const reg = await fakeApp.app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        payload: { email: "test3@test.com", username: "testuser3", password: "password123", timezone: "UTC" },
      });
      const body = reg.json() as { data: { accessToken: string } };
      const token = body.data.accessToken;

      // GET with evil origin should work
      const res = await fakeApp.app.inject({
        method: "GET",
        url: "/api/v1/auth/me",
        headers: {
          authorization: `Bearer ${token}`,
          origin: "https://evil.example.com",
        },
      });
      expect(res.statusCode).toBe(200);
    } finally {
      await fakeApp.app.close();
    }
  });
});
