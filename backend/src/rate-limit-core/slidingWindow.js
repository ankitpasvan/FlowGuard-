/**
 * Sliding Window Counter (weighted)
 *
 * Hinglish: current window ka count pura, aur previous window ka count
 * utna hissa jitna time abhi window me bacha hai. Isse fixed window wala
 * boundary burst smooth ho jata hai, bina har request ka timestamp store kiye.
 *
 * Interview point: O(1) memory per key like fixed window, much smoother
 * than fixed window, but it is an approximation. Exact sliding window log
 * stores every timestamp: accurate but memory-heavy.
 *
 * estimate = previousCount * (1 - elapsedInWindow / windowMs) + currentCount
 */
export class SlidingWindowLimiter {
  constructor({ limit, windowMs }) {
    if (!limit || limit <= 0) throw new Error('limit must be positive');
    if (!windowMs || windowMs <= 0) throw new Error('windowMs must be positive');
    this.limit = limit;
    this.windowMs = windowMs;
    this.windows = new Map();
  }

  consume(key, { cost = 1, now = Date.now() } = {}) {
    const windowStart = Math.floor(now / this.windowMs) * this.windowMs;
    let state = this.windows.get(key);

    if (!state) {
      state = { windowStart, currentCount: 0, previousCount: 0 };
      this.windows.set(key, state);
    } else if (state.windowStart !== windowStart) {
      const windowsPassed = Math.floor((windowStart - state.windowStart) / this.windowMs);
      state.previousCount = windowsPassed === 1 ? state.currentCount : 0;
      state.currentCount = 0;
      state.windowStart = windowStart;
    }

    const elapsedMs = now - windowStart;
    const previousWeight = 1 - elapsedMs / this.windowMs;
    const estimate = state.previousCount * previousWeight + state.currentCount;

    const allowed = estimate + cost <= this.limit;
    if (allowed) {
      state.currentCount += cost;
    }

    const estimateAfter = estimate + (allowed ? cost : 0);
    const resetAt = windowStart + this.windowMs;

    let retryAfterMs = 0;
    if (!allowed) {
      if (state.previousCount > 0 && state.currentCount + cost <= this.limit) {
        const maxWeight =
          (this.limit - cost - state.currentCount) / state.previousCount;
        const elapsedNeededMs = this.windowMs * (1 - maxWeight);
        retryAfterMs = Math.max(1, Math.ceil(elapsedNeededMs - elapsedMs));
      } else {
        retryAfterMs = resetAt - now;
      }
    }

    return {
      allowed,
      algorithm: 'sliding-window',
      limit: this.limit,
      remaining: Math.max(0, Math.floor(this.limit - estimateAfter)),
      retryAfterMs,
      resetAt,
    };
  }

  reset(key) {
    if (key === undefined) this.windows.clear();
    else this.windows.delete(key);
  }
}
