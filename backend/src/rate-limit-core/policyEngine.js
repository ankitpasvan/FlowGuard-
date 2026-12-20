import { FixedWindowLimiter } from './fixedWindow.js';
import { LeakyBucketLimiter } from './leakyBucket.js';
import { SlidingWindowLimiter } from './slidingWindow.js';
import { TokenBucketLimiter } from './tokenBucket.js';

export const RATE_LIMIT_ALGORITHMS = [
  'token-bucket',
  'fixed-window',
  'sliding-window',
  'leaky-bucket',
];

/**
 * A policy is the unit an admin configures in later phases:
 * { id, algorithm, limit, windowMs, capacity?, burst? }
 *
 * For token-bucket, capacity defaults to limit and refill rate is
 * limit per window, so one policy shape works for all four algorithms.
 */
export function createLimiter(policy) {
  const { algorithm, limit, windowMs } = policy;

  switch (algorithm) {
    case 'token-bucket':
      return new TokenBucketLimiter({
        capacity: policy.capacity || limit,
        refillRatePerSecond: limit / (windowMs / 1000),
      });
    case 'fixed-window':
      return new FixedWindowLimiter({ limit, windowMs });
    case 'sliding-window':
      return new SlidingWindowLimiter({ limit, windowMs });
    case 'leaky-bucket':
      return new LeakyBucketLimiter({
        limit,
        windowMs,
        burst: policy.burst || policy.capacity || limit,
      });
    default:
      throw new Error(`Unknown rate limit algorithm: ${algorithm}`);
  }
}

/**
 * Policy precedence, most specific wins:
 * API key policy > route policy > tenant policy > plan default.
 *
 * Hinglish: jo policy sabse specific hai wahi lagegi. Ek khaas API key par
 * alag limit chahiye to wo route/tenant/plan sabko override karegi.
 */
export function resolvePolicy({ apiKeyPolicy, routePolicy, tenantPolicy, planPolicy } = {}) {
  if (apiKeyPolicy) return { policy: apiKeyPolicy, source: 'api-key' };
  if (routePolicy) return { policy: routePolicy, source: 'route' };
  if (tenantPolicy) return { policy: tenantPolicy, source: 'tenant' };
  if (planPolicy) return { policy: planPolicy, source: 'plan' };
  return { policy: null, source: null };
}

export function planDefaultPolicy(plan) {
  return {
    id: `plan:${plan.slug}`,
    algorithm: 'token-bucket',
    limit: plan.requestsPerMinute,
    windowMs: 60000,
    capacity: plan.requestsPerMinute,
  };
}

/**
 * Holds one limiter instance per policy id so state is shared correctly
 * across requests. In Phase 5 the same policy shape moves to Redis Lua
 * scripts so multiple gateway instances share one counter.
 */
export class PolicyEngine {
  constructor() {
    this.limiters = new Map();
  }

  limiterFor(policy) {
    const key = policy.id || `${policy.algorithm}:${policy.limit}:${policy.windowMs}`;
    if (!this.limiters.has(key)) {
      this.limiters.set(key, createLimiter(policy));
    }
    return this.limiters.get(key);
  }

  check(policy, identityKey, { cost = 1, now = Date.now() } = {}) {
    if (!policy) {
      return {
        allowed: true,
        algorithm: null,
        limit: null,
        remaining: null,
        retryAfterMs: 0,
        resetAt: null,
      };
    }
    return this.limiterFor(policy).consume(identityKey, { cost, now });
  }

  reset() {
    this.limiters.clear();
  }
}

export function rateLimitHeaders(decision) {
  if (!decision || decision.limit === null || decision.limit === undefined) {
    return {};
  }

  const headers = {
    'X-RateLimit-Limit': String(decision.limit),
    'X-RateLimit-Remaining': String(Math.max(0, decision.remaining)),
    'X-RateLimit-Reset': String(Math.ceil(decision.resetAt / 1000)),
  };

  if (!decision.allowed) {
    headers['Retry-After'] = String(Math.max(1, Math.ceil(decision.retryAfterMs / 1000)));
  }

  return headers;
}
