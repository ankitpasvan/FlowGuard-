import mongoose from 'mongoose';
import request from 'supertest';
import { env } from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { app } from '../src/control-plane/app.js';
import { verifyApiKey } from '../src/modules/apiKeys/apiKey.service.js';
import { seedPlans } from '../src/modules/plans/plan.service.js';

let ownerToken;
let viewerToken;
let outsiderToken;
let tenantId;
let viewerId;
let createdKeyId;
let plainKey;

beforeAll(async () => {
  await connectDB(env.MONGODB_TEST_URI);
  await mongoose.connection.dropDatabase();
  await seedPlans();
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await disconnectDB();
});

describe('Phase 2 identity, tenancy, RBAC and API keys', () => {
  test('register owner and reject duplicate email', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Ankit Owner', email: 'owner@flowguard.test', password: 'password123' });

    expect(response.status).toBe(201);
    expect(response.body.data.token).toBeTruthy();
    expect(response.body.data.user.passwordHash).toBeUndefined();
    ownerToken = response.body.data.token;

    const duplicate = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Duplicate', email: 'owner@flowguard.test', password: 'password123' });

    expect(duplicate.status).toBe(409);
  });

  test('login rejects wrong password and accepts correct password', async () => {
    const wrong = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'owner@flowguard.test', password: 'wrong-password' });
    expect(wrong.status).toBe(401);

    const correct = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'owner@flowguard.test', password: 'password123' });
    expect(correct.status).toBe(200);
    ownerToken = correct.body.data.token;
  });

  test('owner creates tenant and becomes owner', async () => {
    const response = await request(app)
      .post('/api/v1/tenants')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Acme APIs' });

    expect(response.status).toBe(201);
    expect(response.body.data.role).toBe('owner');
    expect(response.body.data.tenant.slug).toBe('acme-apis');
    tenantId = response.body.data.tenant._id;
  });

  test('plans are seeded', async () => {
    const response = await request(app)
      .get('/api/v1/plans')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data.plans).toHaveLength(4);
    expect(response.body.data.plans[0].slug).toBe('free');
  });

  test('viewer can be added but cannot create or list API keys', async () => {
    const viewer = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Viewer User', email: 'viewer@flowguard.test', password: 'password123' });
    viewerToken = viewer.body.data.token;
    viewerId = viewer.body.data.user._id;

    const add = await request(app)
      .post(`/api/v1/tenants/${tenantId}/members`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: 'viewer@flowguard.test', role: 'viewer' });
    expect(add.status).toBe(201);

    const createKey = await request(app)
      .post(`/api/v1/tenants/${tenantId}/api-keys`)
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ name: 'Viewer Key' });
    expect(createKey.status).toBe(403);

    const listKeys = await request(app)
      .get(`/api/v1/tenants/${tenantId}/api-keys`)
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(listKeys.status).toBe(403);
  });

  test('outsider cannot access tenant', async () => {
    const outsider = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Outsider', email: 'outsider@flowguard.test', password: 'password123' });
    outsiderToken = outsider.body.data.token;

    const response = await request(app)
      .get(`/api/v1/tenants/${tenantId}`)
      .set('Authorization', `Bearer ${outsiderToken}`);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('TENANT_ACCESS_DENIED');
  });

  test('owner creates API key, plain key shown once and hash never listed', async () => {
    const create = await request(app)
      .post(`/api/v1/tenants/${tenantId}/api-keys`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Production Key' });

    expect(create.status).toBe(201);
    expect(create.body.data.plainKey).toMatch(/^fg_live_[a-f0-9]+_[a-f0-9]+$/);
    expect(create.body.data.apiKey.keyHash).toBeUndefined();
    plainKey = create.body.data.plainKey;
    createdKeyId = create.body.data.apiKey._id;

    const list = await request(app)
      .get(`/api/v1/tenants/${tenantId}/api-keys`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(list.status).toBe(200);
    expect(list.body.data.apiKeys).toHaveLength(1);
    expect(list.body.data.apiKeys[0].keyHash).toBeUndefined();
    expect(JSON.stringify(list.body)).not.toContain(plainKey);

    const verified = await verifyApiKey(plainKey);
    expect(verified).toBeTruthy();
    expect(verified.tenant.toString()).toBe(tenantId);
  });

  test('rotate creates new key and revokes old key', async () => {
    const rotate = await request(app)
      .post(`/api/v1/tenants/${tenantId}/api-keys/${createdKeyId}/rotate`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(rotate.status).toBe(201);
    expect(rotate.body.data.plainKey).not.toBe(plainKey);

    const oldVerified = await verifyApiKey(plainKey);
    expect(oldVerified).toBeNull();

    plainKey = rotate.body.data.plainKey;
    createdKeyId = rotate.body.data.apiKey._id;
  });

  test('revoked key no longer verifies', async () => {
    const revoke = await request(app)
      .delete(`/api/v1/tenants/${tenantId}/api-keys/${createdKeyId}`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(revoke.status).toBe(200);
    expect(revoke.body.data.apiKey.status).toBe('revoked');

    const verified = await verifyApiKey(plainKey);
    expect(verified).toBeNull();
  });

  test('owner cannot be removed', async () => {
    const me = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${ownerToken}`);

    const response = await request(app)
      .delete(`/api/v1/tenants/${tenantId}/members/${me.body.data.user._id}`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('OWNER_PROTECTED');
    expect(viewerId).toBeTruthy();
  });
});
