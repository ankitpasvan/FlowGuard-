/**
 * Fixed Window Counter
 *
 * Hinglish: time ko fixed hisso me baant do, jaise har 1 minute ki window.
 * Har window me limit tak requests allowed. Nayi window = counter reset.
 *
 * Interview point: simplest and cheapest, but has the boundary burst problem:
 * limit requests at the end of one window plus limit at the start of the next
 * means 2x limit can pass in a short time around the boundary.
 */
export class FixedWindowLimiter {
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

    if (!state || state.windowStart !== windowStart) {
      state = { windowStart, count: 0 };
      this.windows.set(key, state);
    }

    const allowed = state.count + cost <= this.limit;
    if (allowed) {
      state.count += cost;
    }

    const resetAt = windowStart + this.windowMs;

    return {
      allowed,
      algorithm: 'fixed-window',
      limit: this.limit,
      remaining: Math.max(0, this.limit - state.count),
      retryAfterMs: allowed ? 0 : resetAt - now,
      resetAt,
    };
  }

  reset(key) {
    if (key === undefined) this.windows.clear();
    else this.windows.delete(key);
  }
}
