import { apiError } from "@spacestudy/contracts";

type Bucket = { tokens: number; updatedAt: number };

/**
 * In-process fixed-window limiter, sufficient for a modular monolith and for the
 * Phase 1-2 targets. Phase 3 moves this to Redis (`rl:{scope}:{id}`) so limits
 * hold across gateway instances.
 */
export class RateLimiter {
  private readonly buckets = new Map<string, Bucket>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  /** Throws 429 when the caller is over budget. */
  consume(key: string): void {
    if (!this.tryConsume(key)) {
      throw apiError("RATE_LIMITED", "Too many requests. Please slow down.");
    }
  }

  tryConsume(key: string): boolean {
    const now = Date.now();
    const bucket = this.buckets.get(key);

    if (!bucket || now - bucket.updatedAt >= this.windowMs) {
      this.buckets.set(key, { tokens: this.limit - 1, updatedAt: now });
      return true;
    }

    if (bucket.tokens <= 0) return false;
    bucket.tokens -= 1;
    return true;
  }

  /** Keeps the map from growing without bound as IPs and accounts churn. */
  sweep(now = Date.now()): void {
    for (const [key, bucket] of this.buckets) {
      if (now - bucket.updatedAt >= this.windowMs) this.buckets.delete(key);
    }
  }

  get size(): number {
    return this.buckets.size;
  }
}

/**
 * Factory that creates a fresh set of limiters. In production we use a single
 * shared instance; in tests we can create a new instance per test for isolation.
 */
export function createLimiters(): {
  loginLimiter: RateLimiter;
  restLimiter: RateLimiter;
  accountLimiter: RateLimiter;
} {
  return {
    loginLimiter: new RateLimiter(20, 15 * 60 * 1000),
    restLimiter: new RateLimiter(120, 60_000),
    accountLimiter: new RateLimiter(5, 15 * 60 * 1000),
  };
}

// Production singleton
const productionLimiters = createLimiters();

export function getLoginLimiter(): RateLimiter {
  return productionLimiters.loginLimiter;
}

export function getRestLimiter(): RateLimiter {
  return productionLimiters.restLimiter;
}

export function getAccountLimiter(): RateLimiter {
  return productionLimiters.accountLimiter;
}

// Periodic sweep for production
setInterval(() => {
  productionLimiters.loginLimiter.sweep();
  productionLimiters.restLimiter.sweep();
  productionLimiters.accountLimiter.sweep();
}, 60_000).unref();
