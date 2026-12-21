import client from 'prom-client';

/**
 * Prometheus metrics.
 * Labels bounded rakhe hain (method, status class) — API key ya tenant
 * ID label kabhi nahi, warna cardinality explode ho jayegi.
 */
export const registry = new client.Registry();
client.collectDefaultMetrics({ register: registry, prefix: 'flowguard_' });

export const httpRequestsTotal = new client.Counter({
  name: 'flowguard_http_requests_total',
  help: 'Total HTTP requests by service, method and status class',
  labelNames: ['service', 'method', 'status_class'],
  registers: [registry],
});

export const httpRequestDuration = new client.Histogram({
  name: 'flowguard_http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['service', 'method'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [registry],
});

export const rateLimitedTotal = new client.Counter({
  name: 'flowguard_rate_limited_total',
  help: 'Requests rejected by rate limiting or quota',
  registers: [registry],
});

export const ipBlockedTotal = new client.Counter({
  name: 'flowguard_ip_blocked_total',
  help: 'Requests rejected by IP blocks',
  registers: [registry],
});

export const circuitOpenTotal = new client.Counter({
  name: 'flowguard_circuit_open_total',
  help: 'Requests rejected by open circuit breaker',
  registers: [registry],
});

export function metricsMiddleware(service) {
  return (req, res, next) => {
    const endTimer = httpRequestDuration.startTimer({ service, method: req.method });
    res.on('finish', () => {
      httpRequestsTotal.inc({
        service,
        method: req.method,
        status_class: `${Math.floor(res.statusCode / 100)}xx`,
      });
      endTimer();
    });
    next();
  };
}

export function metricsHandler() {
  return async (req, res) => {
    res.set('Content-Type', registry.contentType);
    res.send(await registry.metrics());
  };
}
