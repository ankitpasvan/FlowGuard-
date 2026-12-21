/**
 * Circuit Breaker — khud implement kiya hai, koi library nahi.
 *
 * Hinglish: Ghar ka MCB samjho. Backend baar-baar fail ho raha hai to
 * har request ko wahan bhej kar timeout wait karna bekaar hai. Breaker
 * OPEN ho jata hai aur requests turant 503 se reject hoti hain — backend
 * ko recover hone ka time milta hai, client ko fast failure milta hai.
 *
 * States:
 * - CLOSED: sab normal, requests ja rahi hain, failures gin rahe hain.
 * - OPEN: backend down maana gaya, requests turant reject.
 * - HALF_OPEN: cooldown ke baad kuch probe requests allow; success to
 *   CLOSED, failure to wapas OPEN.
 */
export class CircuitBreaker {
  constructor({
    failureThreshold = 5,
    resetTimeoutMs = 30000,
    halfOpenMaxProbes = 2,
  } = {}) {
    this.failureThreshold = failureThreshold;
    this.resetTimeoutMs = resetTimeoutMs;
    this.halfOpenMaxProbes = halfOpenMaxProbes;
    this.state = 'CLOSED';
    this.consecutiveFailures = 0;
    this.openedAt = null;
    this.halfOpenProbes = 0;
    this.halfOpenSuccesses = 0;
  }

  canRequest(now = Date.now()) {
    if (this.state === 'CLOSED') return true;

    if (this.state === 'OPEN') {
      if (now - this.openedAt >= this.resetTimeoutMs) {
        this.state = 'HALF_OPEN';
        this.halfOpenProbes = 0;
        this.halfOpenSuccesses = 0;
        return this.canRequest(now);
      }
      return false;
    }

    // HALF_OPEN: limited probes only
    if (this.halfOpenProbes < this.halfOpenMaxProbes) {
      this.halfOpenProbes += 1;
      return true;
    }
    return false;
  }

  retryAfterMs(now = Date.now()) {
    if (this.state !== 'OPEN') return 0;
    return Math.max(0, this.resetTimeoutMs - (now - this.openedAt));
  }

  recordSuccess() {
    if (this.state === 'HALF_OPEN') {
      this.halfOpenSuccesses += 1;
      if (this.halfOpenSuccesses >= this.halfOpenMaxProbes) {
        this.state = 'CLOSED';
        this.consecutiveFailures = 0;
        this.openedAt = null;
      }
      return;
    }
    this.consecutiveFailures = 0;
  }

  recordFailure(now = Date.now()) {
    if (this.state === 'HALF_OPEN') {
      this.state = 'OPEN';
      this.openedAt = now;
      return;
    }

    this.consecutiveFailures += 1;
    if (this.consecutiveFailures >= this.failureThreshold) {
      this.state = 'OPEN';
      this.openedAt = now;
    }
  }

  snapshot(now = Date.now()) {
    return {
      state: this.state,
      consecutiveFailures: this.consecutiveFailures,
      retryAfterMs: this.retryAfterMs(now),
    };
  }
}
