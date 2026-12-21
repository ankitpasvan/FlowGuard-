/**
 * Adaptive rate limiting.
 *
 * Hinglish: Backend slow ya error-prone ho raha hai to fixed limit
 * kaafi nahi — limit khud kam ho jani chahiye taaki backend recover
 * kar sake. Teen states hain:
 * - NORMAL: multiplier 1 (poori limit)
 * - HIGH: multiplier 0.5 (aadhi limit)
 * - CRITICAL: multiplier 0.25 (chauthai limit)
 *
 * Hysteresis: state upar jaane ka threshold aur neeche aane ka
 * threshold alag hai, warna state har second flip-flop karegi
 * (flapping). Cooldown bhi hai: state badalne ke baad kuch der
 * dobara change nahi hoga.
 */
export class AdaptiveLimiter {
  constructor({
    highLatencyMs = 500,
    criticalLatencyMs = 1500,
    highErrorRate = 0.2,
    criticalErrorRate = 0.5,
    cooldownMs = 10000,
    minSamples = 5,
  } = {}) {
    this.highLatencyMs = highLatencyMs;
    this.criticalLatencyMs = criticalLatencyMs;
    this.highErrorRate = highErrorRate;
    this.criticalErrorRate = criticalErrorRate;
    this.cooldownMs = cooldownMs;
    this.minSamples = minSamples;

    this.state = 'NORMAL';
    this.ewmaLatencyMs = null;
    this.samples = 0;
    this.errors = 0;
    this.lastStateChangeAt = 0;
  }

  multiplier() {
    if (this.state === 'CRITICAL') return 0.25;
    if (this.state === 'HIGH') return 0.5;
    return 1;
  }

  effectiveLimit(baseLimit) {
    return Math.max(1, Math.floor(baseLimit * this.multiplier()));
  }

  record(latencyMs, isError, now = Date.now()) {
    this.samples += 1;
    if (isError) this.errors += 1;

    // EWMA: recent latency ko zyada weight, purani ko kam.
    const alpha = 0.2;
    this.ewmaLatencyMs =
      this.ewmaLatencyMs === null
        ? latencyMs
        : alpha * latencyMs + (1 - alpha) * this.ewmaLatencyMs;

    if (this.samples < this.minSamples) return this.state;
    if (now - this.lastStateChangeAt < this.cooldownMs) return this.state;

    const errorRate = this.errors / this.samples;
    const latency = this.ewmaLatencyMs;
    let nextState = this.state;

    if (latency >= this.criticalLatencyMs || errorRate >= this.criticalErrorRate) {
      nextState = 'CRITICAL';
    } else if (latency >= this.highLatencyMs || errorRate >= this.highErrorRate) {
      nextState = 'HIGH';
    } else if (
      latency < this.highLatencyMs * 0.7 &&
      errorRate < this.highErrorRate * 0.5
    ) {
      // Hysteresis: neeche aane ke liye clearly healthy hona padega.
      nextState = 'NORMAL';
    }

    if (nextState !== this.state) {
      this.state = nextState;
      this.lastStateChangeAt = now;
      // Nayi state me fresh measurement shuru karo.
      this.samples = 0;
      this.errors = 0;
    }

    return this.state;
  }

  snapshot() {
    return {
      state: this.state,
      multiplier: this.multiplier(),
      ewmaLatencyMs:
        this.ewmaLatencyMs === null ? null : Math.round(this.ewmaLatencyMs),
      samples: this.samples,
    };
  }
}
