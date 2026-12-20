import {
  FIXED_WINDOW_LUA,
  LEAKY_BUCKET_LUA,
  SLIDING_WINDOW_LUA,
  TOKEN_BUCKET_LUA,
} from './redisScripts.js';

/**
 * Distributed rate limiter backed by Redis Lua scripts.
 *
 * Identity key example: tenantId:apiKeyId:routeId
 * Redis key example:    fg:rl:token-bucket:<identity>
 *
 * Sab gateway instances same Redis keys use karte hain, isliye limit
 * total exact rehti hai, per-instance nahi.
 */
export class RedisRateLimiter {
  constructor(redis) {
    this.redis = redis;
  }

  async ensureConnected() {
    if (this.redis.status === 'ready') return;
    if (this.redis.status === 'wait') {
      await this.redis.connect();
      return;
    }
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new Error('Redis connect timeout')),
        2000,
      );
      this.redis.once('ready', () => {
        clearTimeout(timeout);
        resolve();
      });
      this.redis.once('error', (error) => {
        clearTimeout(timeout);
        reject(error);
      });
    });
  }

  async check(policy, identityKey, { cost = 1, now = Date.now() } = {}) {
    await this.ensureConnected();
    const { algorithm, limit, windowMs } = policy;
    let result;

    if (algorithm === 'token-bucket') {
      const capacity = policy.capacity || limit;
      const refillPerMs = limit / windowMs;
      result = await this.redis.eval(
        TOKEN_BUCKET_LUA,
        1,
        `fg:rl:token-bucket:${identityKey}`,
        capacity,
        refillPerMs,
        cost,
        now,
      );
    } else if (algorithm === 'fixed-window') {
      const windowStart = Math.floor(now / windowMs) * windowMs;
      result = await this.redis.eval(
        FIXED_WINDOW_LUA,
        1,
        `fg:rl:fixed-window:${identityKey}:${windowStart}`,
        limit,
        cost,
        now,
        windowStart + windowMs,
      );
    } else if (algorithm === 'sliding-window') {
      const windowStart = Math.floor(now / windowMs) * windowMs;
      result = await this.redis.eval(
        SLIDING_WINDOW_LUA,
        2,
        `fg:rl:sliding-window:${identityKey}:${windowStart}`,
        `fg:rl:sliding-window:${identityKey}:${windowStart - windowMs}`,
        limit,
        cost,
        now,
        windowMs,
        windowStart,
      );
    } else if (algorithm === 'leaky-bucket') {
      const burst = policy.burst || policy.capacity || limit;
      const emissionIntervalMs = windowMs / limit;
      const toleranceMs = emissionIntervalMs * (burst - 1);
      result = await this.redis.eval(
        LEAKY_BUCKET_LUA,
        1,
        `fg:rl:leaky-bucket:${identityKey}`,
        emissionIntervalMs,
        toleranceMs,
        burst,
        cost,
        now,
      );
    } else {
      throw new Error(`Unknown rate limit algorithm: ${algorithm}`);
    }

    const [allowed, remaining, retryAfterMs, resetAt] = result;
    return {
      allowed: allowed === 1,
      algorithm,
      limit,
      remaining,
      retryAfterMs,
      resetAt,
    };
  }

  async checkMonthlyQuota(identityKey, monthlyQuota, { cost = 1, now = Date.now() } = {}) {
    if (!monthlyQuota) {
      return { allowed: true, limit: null, remaining: null, retryAfterMs: 0, resetAt: null };
    }

    await this.ensureConnected();
    const date = new Date(now);
    const monthKey = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
    const resetAt = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);

    const [allowed, remaining, retryAfterMs] = await this.redis.eval(
      FIXED_WINDOW_LUA,
      1,
      `fg:quota:${identityKey}:${monthKey}`,
      monthlyQuota,
      cost,
      now,
      resetAt,
    );

    return {
      allowed: allowed === 1,
      algorithm: 'monthly-quota',
      limit: monthlyQuota,
      remaining,
      retryAfterMs,
      resetAt,
    };
  }
}
