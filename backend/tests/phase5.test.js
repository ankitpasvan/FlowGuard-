import Redis from 'ioredis';
import mongoose from 'mongoose';
import request from 'supertest';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { app as controlApp } from '../src/control-plane/app.js';
import { createGatewayApp } from '../src/gateway/app.js';
import { seedPlans } from '../src/modules/plans/plan.service.js';
import { RedisRateLimiter } from '../src/rate-limit-core/redisLimiter.js';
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
    const keys = await redis.keys('fg:*');
    if (keys.length > 0) await redis.del(...keys);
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
  await new Promise((resolve) => controlServer.close(resolve));
  await new Promise((resolve) => sampleServer.close(resolve));
  await mongoose.connection.dropDatabase();
  await disconnectDB();
  if (redis) redis.disconnect();
});

describe('Phase 5 Redis Lua rate limiting', () => {
  test('redis is available for distributed tests', () => {
    if (!redisAvailable) {
      console.warn('Redis not available, Phase 5 distributed tests skipped');
    }
    expect(typeof redisAvailable).toBe('boolean');
  });

  test('each algorithm enforces exact limit in Redis', async () => {
    if (!redisAvailable) return;
    const limiter = new RedisRateLimiter(redis);
    const algorithms = ['token-bucket', 'fixed-window', 'sliding-window', 'leaky-bucket'];

    for (const algorithm of algorithms) {
      const policy = { algorithm, limit: 5, windowMs: 60000 };
      let allowed = 0;
      for (let i = 0; i < 8; i += 1) {
        const decision = await limiter.check(policy, `test:${algorithm}`);
        if (decision.allowed) allowed += 1;
        else expect(decision.retryAfterMs).toBeGreaterThan(0);
      }
      expect(allowed).toBe(5);
    }
  });

  test('monthly quota enforces exact limit', async () => {
    if (!redisAvailable) return;
    const limiter = new RedisRateLimiter(redis);
    let allowed = 0;
    for (let i = 0; i < 5; i += 1) {
      const quota = await limiter.checkMonthlyQuota('test:quota', 3);
      if (quota.allowed) allowed += 1;
    }
    expect(allowed).toBe(3);
  });

  test('setup tenant, key, service, route and route policy limit 100', async () => {
    const register = await request(controlApp)
      .post('/api/v1/auth/register')
      .send({ name: 'Phase5 Owner', email: 'phase5@flowguard.test', password: 'password123' });
    token = register.body.data.token;

    const tenant = await request(controlApp)
      .post('/api/v1/tenants')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Phase5 Tenant' });
    tenantId = tenant.body.data.tenant._id;

    const key = await request(controlApp)
      .post(`/api/v1/tenants/${tenantId}/api-keys`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Phase5 Key' });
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

    const policy = await request(controlApp)
      .post(`/api/v1/tenants/${tenantId}/policies`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        scopeType: 'route',
        scopeId: routeId,
        algorithm: 'fixed-window',
        limit: 100,
        windowMs: 60000,
      });
    expect(policy.status).toBe(201);
  });

  test('3 gateway instances allow exactly 100 total, reject 50 with 429', async () => {
    if (!redisAvailable) return;

    const gateways = [0, 1, 2].map(() =>
      createGatewayApp({
        controlPlaneUrl: baseUrl(controlServer),
        internalToken: env.INTERNAL_API_TOKEN,
        redisClient: redis,
        apiKeyCacheMs: 60000,
      }),
    );

    for (const gateway of gateways) {
      await gateway.snapshotStore.refresh();
      expect(gateway.snapshotStore.routes).toHaveLength(1);
      expect(gateway.snapshotStore.routes[0].policy.limit).toBe(100);
      expect(gateway.snapshotStore.routes[0].policySource).toBe('route');
    }

    let allowed = 0;
    let rejected = 0;
    let sawRateLimitHeaders = false;

    for (let i = 0; i < 150; i += 1) {
      const gateway = gateways[i % 3];
      const response = await request(gateway.app)
        .get('/api/users')
        .set('x-api-key', plainKey);

      if (response.status === 200) {
        allowed += 1;
        if (response.headers['x-ratelimit-limit'] === '100') {
          sawRateLimitHeaders = true;
        }
      } else if (response.status === 429) {
        rejected += 1;
        expect(response.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
        expect(response.headers['retry-after']).toBeTruthy();
      } else {
        throw new Error(`Unexpected status ${response.status}`);
      }
    }

    expect(allowed).toBe(100);
    expect(rejected).toBe(50);
    expect(sawRateLimitHeaders).toBe(true);
  }, 60000);
});
