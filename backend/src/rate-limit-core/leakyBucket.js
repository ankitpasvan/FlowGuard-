/**
 * Leaky Bucket as GCRA (Generic Cell Rate Algorithm)
 *
 * Hinglish: bucket me paani bharta hai aur fixed speed se leak hota hai.
 * Hum requests ko queue me delay nahi karte; GCRA sirf ek number store karta
 * hai: Theoretical Arrival Time (TAT). Request tab allowed hai jab wo
 * schedule se zyada aage na ho.
 *
 * Interview point: GCRA gives leaky-bucket smoothing with O(1) state per key
 * (one timestamp), no queue, no timers. It is what telecom rate limiting
 * and libraries like redis-cell use.
 *
 * emissionInterval = windowMs / limit   (time between two ideal requests)
 * tolerance        = emissionInterval * (burst - 1)
 * allowed if now >= tat - tolerance
 */
export class LeakyBucketLimiter {
  constructor({ limit, windowMs, burst }) {
    if (!limit || limit <= 0) throw new Error('limit must be positive');
    if (!windowMs || windowMs <= 0) throw new Error('windowMs must be positive');
    this.limit = limit;
    this.windowMs = windowMs;
    this.burst = burst || limit;
    this.emissionIntervalMs = windowMs / limit;
    this.toleranceMs = this.emissionIntervalMs * (this.burst - 1);
    this.states = new Map();
  }

  consume(key, { cost = 1, now = Date.now() } = {}) {
    let state = this.states.get(key);
    if (!state) {
      state = { tat: now };
      this.states.set(key, state);
    }

    const earliestAllowedAt = state.tat - this.toleranceMs;
    const allowed = now >= earliestAllowedAt;

    if (allowed) {
      state.tat = Math.max(now, state.tat) + this.emissionIntervalMs * cost;
    }

    const remaining = Math.max(
      0,
      Math.min(
        this.burst,
        Math.floor((this.toleranceMs - (state.tat - now)) / this.emissionIntervalMs) + 1,
      ),
    );

    return {
      allowed,
      algorithm: 'leaky-bucket',
      limit: this.limit,
      remaining: allowed ? remaining : 0,
      retryAfterMs: allowed ? 0 : Math.ceil(earliestAllowedAt - now),
      resetAt: Math.ceil(state.tat),
    };
  }

  reset(key) {
    if (key === undefined) this.states.clear();
    else this.states.delete(key);
  }
}
