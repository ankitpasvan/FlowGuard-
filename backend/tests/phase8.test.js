import Redis from 'ioredis';
import mongoose from 'mongoose';
import request from 'supertest';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { app as controlApp } from '../src/control-plane/app.js';
import { AdaptiveLimiter } from '../src/gateway/adaptiveLimiter.js';
import { createGatewayApp } from '../src/gateway/app.js';
import { CircuitBreaker } from '../src/gateway/circuitBreaker.js';
import { seedPlans } from '../src/modules/plans/plan.service.js';

describe('CircuitBreaker state machine', () => {
  test('CLOSED -> OPEN after threshold, HALF_OPEN probe, CLOSED on success', () => {
    const breaker = new CircuitBreaker({
      failureThreshold: 3,
      resetTimeoutMs: 1000,
      halfOpenMaxProbes: 2,
    });
    const t0 = 100000;

    expect(breaker.canRequest(t0)).toBe(true);
    breaker.recordFailure(t0);
    breaker.recordFailure(t0);
    expect(breaker.state).toBe('CLOSED');
    breaker.recordFailure(t0);
    expect(breaker.state).toBe('OPEN');
    expect(breaker.canRequest(t0 + 100)).toBe(false);
    expect(breaker.retryAfterMs(t0 + 100)).toBe(900);

    expect(breaker.canRequest(t0 + 1001)).toBe(true);
    expect(breaker.state).toBe('HALF_OPEN');
    breaker.recordSuccess();
    expect(breaker.state).toBe('HALF_OPEN');
    expect(breaker.canRequest(t0 + 1002)).toBe(true);
    breaker.recordSuccess();
    expect(breaker.state).toBe('CLOSED');
    expect(breaker.consecutiveFailures).toBe(0);
  });

  test('HALF_OPEN failure reopens circuit', () => {
    const breaker = new CircuitBreaker({
      failureThreshold: 1,
      resetTimeoutMs: 1000,
      halfOpenMaxProbes: 1,
    });
    breaker.recordFailure(0);
    expect(breaker.state).toBe('OPEN');
    expect(breaker.canRequest(1001)).toBe(true);
    breaker.recordFailure(1001);
    expect(breaker.state).toBe('OPEN');
    expect(breaker.canRequest(1500)).toBe(false);
  });

  test('success resets consecutive failures', () => {
    const breaker = new CircuitBreaker({ failureThreshold: 3 });
    breaker.recordFailure();
    breaker.recordFailure();
    breaker.recordSuccess();
    breaker.recordFailure();
    breaker.recordFailure();
    expect(breaker.state).toBe('CLOSED');
  });
});

describe('AdaptiveLimiter', () => {
  test('healthy backend stays NORMAL with full limit', () => {
    const limiter = new AdaptiveLimiter({ cooldownMs: 0, minSamples: 3 });
    for (let i = 0; i < 10; i += 1) limiter.record(50, false, i);
    expect(limiter.state).toBe('NORMAL');
    expect(limiter.effectiveLimit(100)).toBe(100);
  });

  test('high latency moves to HIGH and halves limit', () => {
    const limiter = new AdaptiveLimiter({
      highLatencyMs: 500,
      criticalLatencyMs: 1500,
      cooldownMs: 0,
      minSamples: 3,
    });
    for (let i = 0; i < 10; i += 1) limiter.record(800, false, i * 100);
    expect(limiter.state).toBe('HIGH');
    expect(limiter.effectiveLimit(100)).toBe(50);
  });

  test('critical latency moves to CRITICAL quarter limit', () => {
    const limiter = new AdaptiveLimiter({
      highLatencyMs: 500,
      criticalLatencyMs: 1500,
      cooldownMs: 0,
      minSamples: 3,
    });
    for (let i = 0; i < 10; i += 1) limiter.record(3000, false, i * 100);
    expect(limiter.state).toBe('CRITICAL');
    expect(limiter.effectiveLimit(100)).toBe(25);
  });

  test('high error rate triggers HIGH even with low latency', () => {
    const limiter = new AdaptiveLimiter({
      highErrorRate: 0.2,
      criticalErrorRate: 0.5,
      cooldownMs: 0,
      minSamples: 5,
    });
    for (let i = 0; i < 10; i += 1) limiter.record(50, i % 3 === 0, i * 100);
    expect(['HIGH', 'CRITICAL']).toContain(limiter.state);
  });
});

describe('Gateway circuit breaker integration', () => {
  let redis;
  let controlServer;
  let token;
  let tenantId;
  let plainKey;

  function listen(app) {
    return new Promise((resolve) => {
      const server = app.listen(0, () => resolve(server));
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
      const keys = await redis.keys('fg:*');
      if (keys.length > 0) await redis.del(...keys);
    } catch {
      // Redis down: gateway fail-open, circuit test still works.
    }

    await connectDB(env.MONGODB_TEST_URI);
    await mongoose.connection.dropDatabase();
    await seedPlans();
    controlServer = await listen(controlApp);
  });

  afterAll(async () => {
    await new Promise((resolve) => controlServer.close(resolve));
    await mongoose.connection.dropDatabase();
    await disconnectDB();
    if (redis) redis.disconnect();
  });

  test('dead backend opens circuit and third request fails fast with 503', async () => {
    const register = await request(controlApp)
      .post('/api/v1/auth/register')
      .send({ name: 'Phase8 Owner', email: 'phase8@flowguard.test', password: 'password123' });
    token = register.body.data.token;

    const tenant = await request(controlApp)
      .post('/api/v1/tenants')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Phase8 Tenant' });
    tenantId = tenant.body.data.tenant._id;

    const key = await request(controlApp)
      .post(`/api/v1/tenants/${tenantId}/api-keys`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Phase8 Key' });
    plainKey = key.body.data.plainKey;

    const service = await request(controlApp)
      .post(`/api/v1/tenants/${tenantId}/services`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Dead Backend', baseUrl: 'http://127.0.0.1:59999', timeoutMs: 1000 });

    await request(controlApp)
      .post(`/api/v1/tenants/${tenantId}/routes`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        serviceId: service.body.data.service._id,
        name: 'Dead API',
        pathPrefix: '/api',
        methods: ['ALL'],
        stripPrefix: true,
      });

    const gateway = createGatewayApp({
      controlPlaneUrl: `http://127.0.0.1:${controlServer.address().port}`,
      internalToken: env.INTERNAL_API_TOKEN,
      redisClient: redis,
      apiKeyCacheMs: 60000,
      circuitBreakerConfig: { failureThreshold: 2, resetTimeoutMs: 60000 },
      analyticsProducer: { publish: () => {} },
    });
    await gateway.snapshotStore.refresh();

    const first = await request(gateway.app).get('/api/users').set('x-api-key', plainKey);
    expect(first.status).toBe(502);
    const second = await request(gateway.app).get('/api/users').set('x-api-key', plainKey);
    expect(second.status).toBe(502);

    const started = Date.now();
    const third = await request(gateway.app).get('/api/users').set('x-api-key', plainKey);
    expect(third.status).toBe(503);
    expect(third.body.error.code).toBe('CIRCUIT_OPEN');
    expect(third.headers['retry-after']).toBeTruthy();
    expect(Date.now() - started).toBeLessThan(1000);
  });
});
