# Phase 8 - Adaptive Limiting and Circuit Breaker

## Circuit Breaker (khud implement kiya)
Teen states: CLOSED (normal), OPEN (backend down, turant 503),
HALF_OPEN (cooldown ke baad probe requests). Failure threshold cross
hote hi OPEN; probe success par CLOSED, failure par wapas OPEN.
Har backend service ka apna breaker hai.

## Adaptive Limiting
Backend latency/error badhe to limit khud kam hoti hai:
NORMAL x1, HIGH x0.5, CRITICAL x0.25. EWMA latency + error rate
signals hain. Hysteresis aur cooldown flapping rokte hain.
Response header: X-FlowGuard-Adaptive-State.

## Graceful shutdown
SIGTERM/SIGINT par gateway nayi connections band karke purani drain
karta hai, 10 second timeout ke saath.

## Env config
CIRCUIT_FAILURE_THRESHOLD, CIRCUIT_RESET_TIMEOUT_MS,
ADAPTIVE_HIGH_LATENCY_MS, ADAPTIVE_CRITICAL_LATENCY_MS
