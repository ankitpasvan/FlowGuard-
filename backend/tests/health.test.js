import request from 'supertest';
import { app as gatewayApp } from '../src/gateway/app.js';
import { app as controlPlaneApp } from '../src/control-plane/app.js';
import { app as sampleBackendApp } from '../src/sample-backend/app.js';

describe('Health endpoints', () => {
  test.each([
    ['gateway', gatewayApp],
    ['control-plane', controlPlaneApp],
    ['sample-backend', sampleBackendApp],
  ])('%s health endpoint returns ok', async (service, app) => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.service).toBe(service);
    expect(response.body.status).toBe('ok');
    expect(response.body.phase).toBe(10);
  });

  test('gateway requires api key for proxied routes', async () => {
    const response = await request(gatewayApp).get('/does-not-exist');

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('API_KEY_REQUIRED');
  });

  test('unknown control-plane route returns structured 404', async () => {
    const response = await request(controlPlaneApp).get('/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});
