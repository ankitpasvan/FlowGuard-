import {
  FixedWindowLimiter,
  LeakyBucketLimiter,
  PolicyEngine,
  SlidingWindowLimiter,
  TokenBucketLimiter,
  createLimiter,
  planDefaultPolicy,
  rateLimitHeaders,
  resolvePolicy,
} from '../src/rate-limit-core/index.js';

describe('Token Bucket', () => {
  test('allows burst up to capacity then rejects with retryAfter', () => {
    const limiter = new TokenBucketLimiter({ capacity: 5, refillRatePerSecond: 1 });
    const now = 1000000;

    for (let i = 0; i < 5; i += 1) {
      expect(limiter.consume('key', { now }).allowed).toBe(true);
    }

    const denied = limiter.consume('key', { now });
    expect(denied.allowed).toBe(false);
    expect(denied.remaining).toBe(0);
    expect(denied.retryAfterMs).toBe(1000);
  });

  test('refills over time and never exceeds capacity', () => {
    const limiter = new TokenBucketLimiter({ capacity: 5, refillRatePerSecond: 1 });
    const start = 1000000;

    for (let i = 0; i < 5; i += 1) limiter.consume('key', { now: start });

    expect(limiter.consume('key', { now: start + 2000 }).allowed).toBe(true);
    expect(limiter.consume('key', { now: start + 2000 }).allowed).toBe(true);
    expect(limiter.consume('key', { now: start + 2000 }).allowed).toBe(false);

    const afterLongWait = limiter.consume('key', { now: start + 60000 });
    expect(afterLongWait.allowed).toBe(true);
    expect(afterLongWait.remaining).toBe(4);
  });

  test('keys are isolated and cost is respected', () => {
    const limiter = new TokenBucketLimiter({ capacity: 3, refillRatePerSecond: 1 });
    const now = 1000000;

    expect(limiter.consume('a', { cost: 3, now }).allowed).toBe(true);
    expect(limiter.consume('a', { now }).allowed).toBe(false);
    expect(limiter.consume('b', { now }).allowed).toBe(true);
  });
});

describe('Fixed Window', () => {
  test('limits per window and resets in next window', () => {
    const limiter = new FixedWindowLimiter({ limit: 3, windowMs: 60000 });
    const windowStart = 60000 * 10;

    expect(limiter.consume('key', { now: windowStart }).allowed).toBe(true);
    expect(limiter.consume('key', { now: windowStart + 1000 }).allowed).toBe(true);
    expect(limiter.consume('key', { now: windowStart + 2000 }).allowed).toBe(true);

    const denied = limiter.consume('key', { now: windowStart + 3000 });
    expect(denied.allowed).toBe(false);
    expect(denied.retryAfterMs).toBe(57000);
    expect(denied.resetAt).toBe(windowStart + 60000);

    expect(limiter.consume('key', { now: windowStart + 60000 }).allowed).toBe(true);
  });

  test('boundary burst allows 2x limit around window edge (known weakness)', () => {
    const limiter = new FixedWindowLimiter({ limit: 2, windowMs: 60000 });
    const windowStart = 60000 * 10;

    expect(limiter.consume('key', { now: windowStart + 59000 }).allowed).toBe(true);
    expect(limiter.consume('key', { now: windowStart + 59500 }).allowed).toBe(true);
    expect(limiter.consume('key', { now: windowStart + 60000 }).allowed).toBe(true);
    expect(limiter.consume('key', { now: windowStart + 60500 }).allowed).toBe(true);
  });
});

describe('Sliding Window Counter', () => {
  test('previous window weight smooths boundary burst', () => {
    const limiter = new SlidingWindowLimiter({ limit: 10, windowMs: 60000 });
    const windowStart = 60000 * 10;

    for (let i = 0; i < 10; i += 1) {
      expect(limiter.consume('key', { now: windowStart + 59000 }).allowed).toBe(true);
    }

    // New window just started: previous count still weighs almost fully.
    const denied = limiter.consume('key', { now: windowStart + 60000 });
    expect(denied.allowed).toBe(false);

    // Halfway through the new window, previous weight is 0.5, estimate = 5.
    let allowedCount = 0;
    for (let i = 0; i < 10; i += 1) {
      if (limiter.consume('key', { now: windowStart + 90000 }).allowed) {
        allowedCount += 1;
      }
    }
    expect(allowedCount).toBe(5);
  });

  test('old windows expire completely', () => {
    const limiter = new SlidingWindowLimiter({ limit: 2, windowMs: 60000 });
    const windowStart = 60000 * 10;

    limiter.consume('key', { now: windowStart });
    limiter.consume('key', { now: windowStart });
    expect(limiter.consume('key', { now: windowStart }).allowed).toBe(false);
    expect(limiter.consume('key', { now: windowStart + 180000 }).allowed).toBe(true);
  });
});

describe('Leaky Bucket (GCRA)', () => {
  test('allows burst then enforces emission interval', () => {
    const limiter = new LeakyBucketLimiter({ limit: 5, windowMs: 10000 });
    const now = 1000000;

    for (let i = 0; i < 5; i += 1) {
      expect(limiter.consume('key', { now }).allowed).toBe(true);
    }

    const denied = limiter.consume('key', { now });
    expect(denied.allowed).toBe(false);
    expect(denied.retryAfterMs).toBe(2000);

    expect(limiter.consume('key', { now: now + 2000 }).allowed).toBe(true);
    expect(limiter.consume('key', { now: now + 2000 }).allowed).toBe(false);
    expect(limiter.consume('key', { now: now + 4000 }).allowed).toBe(true);
  });

  test('steady rate at exactly the limit is always allowed', () => {
    const limiter = new LeakyBucketLimiter({ limit: 5, windowMs: 10000, burst: 1 });
    const start = 1000000;

    for (let i = 0; i < 10; i += 1) {
      expect(limiter.consume('key', { now: start + i * 2000 }).allowed).toBe(true);
    }
  });
});

describe('Policy Engine', () => {
  test('precedence: api-key > route > tenant > plan', () => {
    const plan = { id: 'plan', algorithm: 'fixed-window', limit: 60, windowMs: 60000 };
    const tenant = { id: 'tenant', algorithm: 'fixed-window', limit: 100, windowMs: 60000 };
    const route = { id: 'route', algorithm: 'fixed-window', limit: 10, windowMs: 60000 };
    const apiKey = { id: 'key', algorithm: 'fixed-window', limit: 5, windowMs: 60000 };

    expect(resolvePolicy({ planPolicy: plan }).source).toBe('plan');
    expect(resolvePolicy({ tenantPolicy: tenant, planPolicy: plan }).source).toBe('tenant');
    expect(
      resolvePolicy({ routePolicy: route, tenantPolicy: tenant, planPolicy: plan }).source,
    ).toBe('route');
    expect(
      resolvePolicy({
        apiKeyPolicy: apiKey,
        routePolicy: route,
        tenantPolicy: tenant,
        planPolicy: plan,
      }).policy.id,
    ).toBe('key');
    expect(resolvePolicy({}).policy).toBeNull();
  });

  test('engine enforces policy per identity key', () => {
    const engine = new PolicyEngine();
    const policy = { id: 'p1', algorithm: 'fixed-window', limit: 2, windowMs: 60000 };
    const now = 600000;

    expect(engine.check(policy, 'tenant:key1', { now }).allowed).toBe(true);
    expect(engine.check(policy, 'tenant:key1', { now }).allowed).toBe(true);
    expect(engine.check(policy, 'tenant:key1', { now }).allowed).toBe(false);
    expect(engine.check(policy, 'tenant:key2', { now }).allowed).toBe(true);
  });

  test('plan default policy uses plan requestsPerMinute', () => {
    const policy = planDefaultPolicy({ slug: 'free', requestsPerMinute: 60 });
    expect(policy.algorithm).toBe('token-bucket');
    expect(policy.limit).toBe(60);
    expect(policy.windowMs).toBe(60000);
  });

  test('unknown algorithm throws', () => {
    expect(() =>
      createLimiter({ algorithm: 'magic', limit: 1, windowMs: 1000 }),
    ).toThrow('Unknown rate limit algorithm');
  });

  test('rate limit headers include Retry-After only when denied', () => {
    const allowedHeaders = rateLimitHeaders({
      allowed: true,
      limit: 100,
      remaining: 99,
      retryAfterMs: 0,
      resetAt: 1700000000000,
    });
    expect(allowedHeaders['X-RateLimit-Limit']).toBe('100');
    expect(allowedHeaders['X-RateLimit-Remaining']).toBe('99');
    expect(allowedHeaders['Retry-After']).toBeUndefined();

    const deniedHeaders = rateLimitHeaders({
      allowed: false,
      limit: 100,
      remaining: 0,
      retryAfterMs: 2500,
      resetAt: 1700000000000,
    });
    expect(deniedHeaders['Retry-After']).toBe('3');
  });
});
