import Redis from 'ioredis';
import mongoose from 'mongoose';
import request from 'supertest';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { app as controlApp } from '../src/control-plane/app.js';
import { createGatewayApp } from '../src/gateway/app.js';
import { getClientIp } from '../src/gateway/clientIp.js';
import { seedPlans } from '../src/modules/plans/plan.service.js';
import { app as sampleApp } from '../src/sample-backend/app.js';

let redis;
let redisAvailable = false;
let controlServer;
let sampleServer;
let token;
let tenantId;
let plainKey;
let routeId;

function listen(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, () => resolve(server));
  });
}
function baseUrl(server) {
  return `http://127.0.0.1:${server.address().port}`;
}
async function flushRedis() {
  if (!redisAvailable) return;
  const keys = await redis.keys('fg:*');
  if (keys.length > 0) await redis.del(...keys);
}
function makeGateway(extra = {}) {
  return createGatewayApp({
    controlPlaneUrl: baseUrl(controlServer),
    internalToken: env.INTERNAL_API_TOKEN,
    redisClient: redis,
    apiKeyCacheMs: 60000,
    ...extra,
  });
}

beforeAll(async () => {
  redis = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    connectTimeout: 2000,
  });
  redis.on('error', () => {});
  try {
    await redis.connect();
    await redis.ping();
    redisAvailable = true;
    await flushRedis();
  } catch {
    redisAvailable = false;
  }

  await connectDB(env.MONGODB_TEST_URI);
  await mongoose.connection.dropDatabase();
  await seedPlans();
  controlServer = await listen(controlApp);
  sampleServer = await listen(sampleApp);
});

afterAll(async () => {
  await flushRedis();
  await new Promise((resolve) => controlServer.close(resolve));
  await new Promise((resolve) => sampleServer.close(resolve));
  await mongoose.connection.dropDatabase();
  await disconnectDB();
  if (redis) redis.disconnect();
});

describe('Phase 6 IP protection', () => {
  test('client IP: spoofed X-Forwarded-For ignored without trusted proxy', () => {
    const req = {
      socket: { remoteAddress: '::ffff:127.0.0.1' },
      headers: { 'x-forwarded-for': '1.2.3.4' },
    };
    expect(getClientIp(req, 0)).toBe('127.0.0.1');
    expect(getClientIp(req, 1)).toBe('1.2.3.4');
  });

  test('setup tenant, key, service, route', async () => {
    const register = await request(controlApp)
      .post('/api/v1/auth/register')
      .send({ name: 'Phase6 Owner', email: 'phase6@flowguard.test', password: 'password123' });
    token = register.body.data.token;

    const tenant = await request(controlApp)
      .post('/api/v1/tenants')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Phase6 Tenant' });
    tenantId = tenant.body.data.tenant._id;

    const key = await request(controlApp)
      .post(`/api/v1/tenants/${tenantId}/api-keys`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Phase6 Key' });
    plainKey = key.body.data.plainKey;

    const service = await request(controlApp)
      .post(`/api/v1/tenants/${tenantId}/services`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Sample Backend', baseUrl: baseUrl(sampleServer) });

    const route = await request(controlApp)
      .post(`/api/v1/tenants/${tenantId}/routes`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        serviceId: service.body.data.service._id,
        name: 'Sample API',
        pathPrefix: '/api',
        methods: ['ALL'],
        stripPrefix: true,
      });
    routeId = route.body.data.route._id;
    expect(route.status).toBe(201);
  });

  test('manual IP block gives 403, revoke restores access, audit logs written', async () => {
    if (!redisAvailable) return;
    await flushRedis();

    const block = await request(controlApp)
      .post(`/api/v1/tenants/${tenantId}/ip-blocks`)
      .set('Authorization', `Bearer ${token}`)
      .send({ ip: '127.0.0.1', reason: 'test block' });
    expect(block.status).toBe(201);

    const gateway = makeGateway();
    await gateway.snapshotStore.refresh();

    const blocked = await request(gateway.app)
      .get('/api/users')
      .set('x-api-key', plainKey);
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('IP_BLOCKED');

    const revoke = await request(controlApp)
      .delete(`/api/v1/tenants/${tenantId}/ip-blocks/${block.body.data.block._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(revoke.status).toBe(200);

    await gateway.snapshotStore.refresh();
    const allowed = await request(gateway.app)
      .get('/api/users')
      .set('x-api-key', plainKey);
    expect(allowed.status).toBe(200);

    const audit = await request(controlApp)
      .get(`/api/v1/tenants/${tenantId}/audit-logs`)
      .set('Authorization', `Bearer ${token}`);
    const actions = audit.body.data.logs.map((log) => log.action);
    expect(actions).toContain('ip_block.created');
    expect(actions).toContain('ip_block.revoked');
  });

  test('rate limit abuse auto-blocks tenant IP', async () => {
    if (!redisAvailable) return;
    await flushRedis();

    await request(controlApp)
      .post(`/api/v1/tenants/${tenantId}/policies`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        scopeType: 'route',
        scopeId: routeId,
        algorithm: 'fixed-window',
        limit: 1,
        windowMs: 60000,
      });

    const gateway = makeGateway({
      abuseConfig: {
        windowMs: 60000,
        invalidKeyThreshold: 100,
        rateViolationThreshold: 2,
        blockTtlMs: 60000,
      },
    });
    await gateway.snapshotStore.refresh();

    const first = await request(gateway.app).get('/api/users').set('x-api-key', plainKey);
    expect(first.status).toBe(200);
    const second = await request(gateway.app).get('/api/users').set('x-api-key', plainKey);
    expect(second.status).toBe(429);
    const third = await request(gateway.app).get('/api/users').set('x-api-key', plainKey);
    expect(third.status).toBe(429);
    const fourth = await request(gateway.app).get('/api/users').set('x-api-key', plainKey);
    expect(fourth.status).toBe(403);
    expect(fourth.body.error.code).toBe('IP_BLOCKED');
  });

  test('invalid API key abuse auto-blocks IP globally', async () => {
    if (!redisAvailable) return;
    await flushRedis();

    const gateway = makeGateway({
      abuseConfig: {
        windowMs: 60000,
        invalidKeyThreshold: 3,
        rateViolationThreshold: 100,
        blockTtlMs: 60000,
      },
    });
    await gateway.snapshotStore.refresh();

    for (let i = 0; i < 3; i += 1) {
      const response = await request(gateway.app)
        .get('/api/users')
        .set('x-api-key', 'fg_live_badprefix_badsecret');
      expect(response.status).toBe(401);
    }

    const blocked = await request(gateway.app)
      .get('/api/users')
      .set('x-api-key', plainKey);
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('IP_BLOCKED');

    await flushRedis();
  });
});
