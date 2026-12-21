import { Kafka } from 'kafkajs';
import mongoose from 'mongoose';
import request from 'supertest';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { app as controlApp } from '../src/control-plane/app.js';
import {
  AnalyticsProducer,
  TRAFFIC_TOPIC,
} from '../src/gateway/analyticsProducer.js';
import { processTrafficEvent } from '../src/modules/analytics/processEvent.js';
import { seedPlans } from '../src/modules/plans/plan.service.js';

let token;
let tenantId;
let kafkaAvailable = false;

beforeAll(async () => {
  await connectDB(env.MONGODB_TEST_URI);
  await mongoose.connection.dropDatabase();
  await seedPlans();

  const kafka = new Kafka({
    clientId: 'flowguard-test',
    brokers: env.KAFKA_BROKERS.split(','),
    retry: { retries: 1 },
  });
  const admin = kafka.admin();
  try {
    await admin.connect();
    await admin.listTopics();
    kafkaAvailable = true;
    await admin.disconnect();
  } catch {
    kafkaAvailable = false;
  }
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await disconnectDB();
});

describe('Phase 7 Kafka analytics', () => {
  test('setup tenant', async () => {
    const register = await request(controlApp)
      .post('/api/v1/auth/register')
      .send({ name: 'Phase7 Owner', email: 'phase7@flowguard.test', password: 'password123' });
    token = register.body.data.token;

    const tenant = await request(controlApp)
      .post('/api/v1/tenants')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Phase7 Tenant' });
    tenantId = tenant.body.data.tenant._id;
    expect(tenant.status).toBe(201);
  });

  test('processTrafficEvent aggregates and deduplicates', async () => {
    const event = {
      eventId: 'evt-test-1',
      tenantId,
      routeId: 'route-1',
      routeName: 'Sample API',
      method: 'GET',
      path: '/api/users',
      statusCode: 200,
      latencyMs: 40,
      timestamp: new Date().toISOString(),
    };

    const first = await processTrafficEvent(event);
    expect(first.processed).toBe(true);

    const duplicate = await processTrafficEvent(event);
    expect(duplicate.duplicate).toBe(true);

    await processTrafficEvent({
      ...event,
      eventId: 'evt-test-2',
      statusCode: 429,
      latencyMs: 10,
    });
    await processTrafficEvent({
      ...event,
      eventId: 'evt-test-3',
      statusCode: 502,
      latencyMs: 100,
    });

    const summary = await request(controlApp)
      .get(`/api/v1/tenants/${tenantId}/analytics/summary`)
      .set('Authorization', `Bearer ${token}`);

    expect(summary.status).toBe(200);
    expect(summary.body.data.totalRequests).toBe(3);
    expect(summary.body.data.totalRateLimited).toBe(1);
    expect(summary.body.data.totalErrors).toBe(1);
    expect(summary.body.data.averageLatencyMs).toBe(50);
    expect(summary.body.data.byRoute).toHaveLength(1);

    const timeseries = await request(controlApp)
      .get(`/api/v1/tenants/${tenantId}/analytics/timeseries`)
      .set('Authorization', `Bearer ${token}`);
    expect(timeseries.body.data.series).toHaveLength(1);
    expect(timeseries.body.data.series[0].requestCount).toBe(3);
  });

  test('invalid event throws for DLQ handling', async () => {
    await expect(processTrafficEvent({ bad: true })).rejects.toThrow();
  });

  test('gateway producer publishes event that consumer receives', async () => {
    if (!kafkaAvailable) {
      console.warn('Kafka not available, producer e2e skipped');
      return;
    }

    const kafka = new Kafka({
      clientId: 'flowguard-test-consumer',
      brokers: env.KAFKA_BROKERS.split(','),
    });
    const admin = kafka.admin();
    await admin.connect();
    await admin.createTopics({
      topics: [{ topic: TRAFFIC_TOPIC, numPartitions: 3, replicationFactor: 1 }],
    });
    await admin.disconnect();

    const consumer = kafka.consumer({
      groupId: `flowguard-test-${Date.now()}`,
    });
    await consumer.connect();
    await consumer.subscribe({ topic: TRAFFIC_TOPIC, fromBeginning: false });

    const joined = new Promise((resolve) => {
      consumer.on(consumer.events.GROUP_JOIN, resolve);
    });
    const received = new Promise((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new Error('Kafka event not received in time')),
        20000,
      );
      consumer.run({
        eachMessage: async ({ message }) => {
          const event = JSON.parse(message.value.toString());
          if (event.eventId === 'evt-kafka-e2e') {
            clearTimeout(timeout);
            resolve(event);
          }
        },
      });
    });

    await joined;
    const producer = new AnalyticsProducer({});
    producer.publish({
      eventId: 'evt-kafka-e2e',
      tenantId,
      routeId: 'route-1',
      statusCode: 200,
      latencyMs: 5,
      timestamp: new Date().toISOString(),
    });

    const event = await received;
    expect(event.tenantId).toBe(tenantId);

    await producer.disconnect();
    await consumer.disconnect();
  }, 30000);
});
