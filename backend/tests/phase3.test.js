import mongoose from 'mongoose';
import request from 'supertest';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { app as controlApp } from '../src/control-plane/app.js';
import { createGatewayApp } from '../src/gateway/app.js';
import { seedPlans } from '../src/modules/plans/plan.service.js';
import { app as sampleApp } from '../src/sample-backend/app.js';

let controlServer;
let sampleServer;
let gateway;
let token;
let tenantId;
let plainKey;
let serviceId;

function listen(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, () => resolve(server));
  });
}

function baseUrl(server) {
  return `http://127.0.0.1:${server.address().port}`;
}

beforeAll(async () => {
  await connectDB(env.MONGODB_TEST_URI);
  await mongoose.connection.dropDatabase();
  await seedPlans();

  controlServer = await listen(controlApp);
  sampleServer = await listen(sampleApp);

  gateway = createGatewayApp({
    controlPlaneUrl: baseUrl(controlServer),
    internalToken: env.INTERNAL_API_TOKEN,
    apiKeyCacheMs: 1000,
  });
});

afterAll(async () => {
  await new Promise((resolve) => controlServer.close(resolve));
  await new Promise((resolve) => sampleServer.close(resolve));
  await mongoose.connection.dropDatabase();
  await disconnectDB();
});

describe('Phase 3 gateway routing', () => {
  test('setup tenant, api key, service and route', async () => {
    const register = await request(controlApp)
      .post('/api/v1/auth/register')
      .send({ name: 'Gateway Owner', email: 'gateway@flowguard.test', password: 'password123' });
    token = register.body.data.token;

    const tenant = await request(controlApp)
      .post('/api/v1/tenants')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Gateway Tenant' });
    tenantId = tenant.body.data.tenant._id;

    const key = await request(controlApp)
      .post(`/api/v1/tenants/${tenantId}/api-keys`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Gateway Key' });
    plainKey = key.body.data.plainKey;

    const service = await request(controlApp)
      .post(`/api/v1/tenants/${tenantId}/services`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Sample Backend', baseUrl: baseUrl(sampleServer), timeoutMs: 3000 });
    expect(service.status).toBe(201);
    serviceId = service.body.data.service._id;

    const route = await request(controlApp)
      .post(`/api/v1/tenants/${tenantId}/routes`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        serviceId,
        name: 'Sample API',
        pathPrefix: '/api',
        methods: ['ALL'],
        stripPrefix: true,
      });
    expect(route.status).toBe(201);

    await gateway.snapshotStore.refresh();
    expect(gateway.snapshotStore.routes).toHaveLength(1);
  });

  test('gateway proxies GET and strips prefix', async () => {
    const response = await request(gateway.app)
      .get('/api/users')
      .set('x-api-key', plainKey);

    expect(response.status).toBe(200);
    expect(response.body.data.users).toHaveLength(2);
    expect(response.headers['x-flowguard-route']).toBe('Sample API');
  });

  test('gateway forwards POST body and does not leak api key', async () => {
    const response = await request(gateway.app)
      .post('/api/echo?source=test')
      .set('x-api-key', plainKey)
      .send({ hello: 'flowguard' });

    expect(response.status).toBe(200);
    expect(response.body.data.method).toBe('POST');
    expect(response.body.data.path).toBe('/echo');
    expect(response.body.data.body).toEqual({ hello: 'flowguard' });
    expect(response.body.data.tenantId).toBe(tenantId);
    expect(response.body.data.apiKeyLeaked).toBe(false);
  });

  test('missing and invalid api keys are rejected', async () => {
    const missing = await request(gateway.app).get('/api/users');
    expect(missing.status).toBe(401);
    expect(missing.body.error.code).toBe('API_KEY_REQUIRED');

    const invalid = await request(gateway.app)
      .get('/api/users')
      .set('x-api-key', 'fg_live_invalid_invalid');
    expect(invalid.status).toBe(401);
    expect(invalid.body.error.code).toBe('INVALID_API_KEY');
  });

  test('unknown route returns 404', async () => {
    const response = await request(gateway.app)
      .get('/unknown/users')
      .set('x-api-key', plainKey);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
  });

  test('method-specific route rejects other methods', async () => {
    const route = await request(controlApp)
      .post(`/api/v1/tenants/${tenantId}/routes`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        serviceId,
        name: 'Orders Read Only',
        pathPrefix: '/readonly',
        methods: ['GET'],
        stripPrefix: true,
      });
    expect(route.status).toBe(201);

    await gateway.snapshotStore.refresh();

    const allowed = await request(gateway.app)
      .get('/readonly/orders')
      .set('x-api-key', plainKey);
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.orders).toHaveLength(2);

    const blocked = await request(gateway.app)
      .post('/readonly/orders')
      .set('x-api-key', plainKey)
      .send({});
    expect(blocked.status).toBe(404);
  });

  test('dynamic route works after snapshot refresh', async () => {
    const before = await request(gateway.app)
      .get('/dynamic/users')
      .set('x-api-key', plainKey);
    expect(before.status).toBe(404);

    await request(controlApp)
      .post(`/api/v1/tenants/${tenantId}/routes`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        serviceId,
        name: 'Dynamic API',
        pathPrefix: '/dynamic',
        methods: ['ALL'],
        stripPrefix: true,
      });

    await gateway.snapshotStore.refresh();

    const after = await request(gateway.app)
      .get('/dynamic/users')
      .set('x-api-key', plainKey);
    expect(after.status).toBe(200);
  });

  test('upstream unavailable returns 502 and timeout returns 504', async () => {
    const deadService = await request(controlApp)
      .post(`/api/v1/tenants/${tenantId}/services`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Dead Service', baseUrl: 'http://127.0.0.1:9', timeoutMs: 1000 });

    await request(controlApp)
      .post(`/api/v1/tenants/${tenantId}/routes`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        serviceId: deadService.body.data.service._id,
        name: 'Dead Route',
        pathPrefix: '/dead',
        methods: ['ALL'],
        stripPrefix: true,
      });

    const slowService = await request(controlApp)
      .post(`/api/v1/tenants/${tenantId}/services`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Slow Service', baseUrl: baseUrl(sampleServer), timeoutMs: 200 });

    await request(controlApp)
      .post(`/api/v1/tenants/${tenantId}/routes`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        serviceId: slowService.body.data.service._id,
        name: 'Slow Route',
        pathPrefix: '/slow-api',
        methods: ['ALL'],
        stripPrefix: true,
      });

    await gateway.snapshotStore.refresh();

    const unavailable = await request(gateway.app)
      .get('/dead/users')
      .set('x-api-key', plainKey);
    expect(unavailable.status).toBe(502);
    expect(unavailable.body.error.code).toBe('UPSTREAM_UNAVAILABLE');

    const timeout = await request(gateway.app)
      .get('/slow-api/slow?delay=1000')
      .set('x-api-key', plainKey);
    expect(timeout.status).toBe(504);
    expect(timeout.body.error.code).toBe('UPSTREAM_TIMEOUT');
  });

  test('internal snapshot requires internal token', async () => {
    const response = await request(controlApp).get('/internal/route-snapshot');
    expect(response.status).toBe(403);
  });
});
