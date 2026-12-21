import request from 'supertest';
import { app as controlApp } from '../src/control-plane/app.js';
import { createGatewayApp } from '../src/gateway/app.js';

describe('Phase 9 Prometheus metrics', () => {
  test('control plane exposes /metrics with flowguard counters', async () => {
    await request(controlApp).get('/health');
    const response = await request(controlApp).get('/metrics');
    expect(response.status).toBe(200);
    expect(response.text).toContain('flowguard_http_requests_total');
    expect(response.text).toContain('flowguard_http_request_duration_seconds');
  });

  test('gateway exposes protection counters', async () => {
    const gateway = createGatewayApp({
      analyticsProducer: { publish: () => {} },
    });
    const response = await request(gateway.app).get('/metrics');
    expect(response.status).toBe(200);
    expect(response.text).toContain('flowguard_rate_limited_total');
    expect(response.text).toContain('flowguard_ip_blocked_total');
    expect(response.text).toContain('flowguard_circuit_open_total');
  });
});
