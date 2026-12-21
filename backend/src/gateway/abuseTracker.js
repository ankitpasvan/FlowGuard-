/**
 * Abuse detection counters in Redis.
 *
 * Do rules:
 * 1. Invalid API key attempts per IP -> global auto-block.
 *    (Tenant pata nahi hota jab key galat ho, isliye global.)
 * 2. Rate-limit violations per tenant+IP -> tenant auto-block.
 *
 * Auto-blocks Redis me TTL ke saath rehte hain, time khatam = auto unblock.
 */
export class AbuseTracker {
  constructor(redis, config) {
    this.redis = redis;
    this.config = config;
  }

  async isGloballyBlocked(ip) {
    const value = await this.redis.get(`fg:ipblock:global:${ip}`);
    return value !== null;
  }

  async isTenantBlocked(tenantId, ip) {
    const value = await this.redis.get(`fg:ipblock:tenant:${tenantId}:${ip}`);
    return value !== null;
  }

  async recordInvalidKeyAttempt(ip) {
    const key = `fg:abuse:invalid-key:${ip}`;
    const count = await this.redis.incr(key);
    if (count === 1) {
      await this.redis.pexpire(key, this.config.windowMs);
    }

    if (count >= this.config.invalidKeyThreshold) {
      await this.redis.set(
        `fg:ipblock:global:${ip}`,
        'invalid-api-key-abuse',
        'PX',
        this.config.blockTtlMs,
      );
      return true;
    }
    return false;
  }

  async recordRateLimitViolation(tenantId, ip) {
    const key = `fg:abuse:rate-violation:${tenantId}:${ip}`;
    const count = await this.redis.incr(key);
    if (count === 1) {
      await this.redis.pexpire(key, this.config.windowMs);
    }

    if (count >= this.config.rateViolationThreshold) {
      await this.redis.set(
        `fg:ipblock:tenant:${tenantId}:${ip}`,
        'rate-limit-abuse',
        'PX',
        this.config.blockTtlMs,
      );
      return true;
    }
    return false;
  }
}
