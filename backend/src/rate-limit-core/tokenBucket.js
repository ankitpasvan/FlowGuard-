/**
 * Token Bucket
 *
 * Hinglish: bucket me tokens bhare hote hain. Har request 1 token khaati hai.
 * Tokens fixed speed se refill hote hain. Bucket full ho to burst allowed hai,
 * bucket empty ho to request reject hoti hai.
 *
 * Interview point: allows controlled bursts up to capacity while enforcing
 * a long-term average rate of refillRatePerSecond.
 */
export class TokenBucketLimiter {
  constructor({ capacity, refillRatePerSecond }) {
    if (!capacity || capacity <= 0) throw new Error('capacity must be positive');
    if (!refillRatePerSecond || refillRatePerSecond <= 0) {
      throw new Error('refillRatePerSecond must be positive');
    }
    this.capacity = capacity;
    this.refillRatePerSecond = refillRatePerSecond;
    this.buckets = new Map();
  }

  consume(key, { cost = 1, now = Date.now() } = {}) {
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { tokens: this.capacity, lastRefillAt: now };
      this.buckets.set(key, bucket);
    }

    const elapsedMs = Math.max(0, now - bucket.lastRefillAt);
    const refilled = (elapsedMs / 1000) * this.refillRatePerSecond;
    bucket.tokens = Math.min(this.capacity, bucket.tokens + refilled);
    bucket.lastRefillAt = now;

    const allowed = bucket.tokens >= cost;
    if (allowed) {
      bucket.tokens -= cost;
    }

    const retryAfterMs = allowed
      ? 0
      : Math.ceil(((cost - bucket.tokens) / this.refillRatePerSecond) * 1000);
    const resetAfterMs = Math.ceil(
      ((this.capacity - bucket.tokens) / this.refillRatePerSecond) * 1000,
    );

    return {
      allowed,
      algorithm: 'token-bucket',
      limit: this.capacity,
      remaining: Math.floor(bucket.tokens),
      retryAfterMs,
      resetAt: now + resetAfterMs,
    };
  }

  reset(key) {
    if (key === undefined) this.buckets.clear();
    else this.buckets.delete(key);
  }
}
