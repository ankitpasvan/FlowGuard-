import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { AppError } from '../../common/errors/AppError.js';
import { ApiKey } from './apiKey.model.js';

function hashKey(plainKey) {
  return createHash('sha256').update(plainKey).digest('hex');
}

function generatePlainKey() {
  const prefix = randomBytes(6).toString('hex');
  const secret = randomBytes(24).toString('hex');
  return { prefix, plainKey: `fg_live_${prefix}_${secret}` };
}

export async function createApiKey(tenantId, userId, { name, expiresAt }) {
  const { prefix, plainKey } = generatePlainKey();

  const apiKey = await ApiKey.create({
    tenant: tenantId,
    createdBy: userId,
    name,
    prefix,
    keyHash: hashKey(plainKey),
    expiresAt: expiresAt ? new Date(expiresAt) : null,
  });

  // Plain key is returned only once. Only its SHA-256 hash is stored.
  return { apiKey, plainKey };
}

export async function listApiKeys(tenantId) {
  return ApiKey.find({ tenant: tenantId }).sort({ createdAt: -1 });
}

async function findTenantKeyOrFail(tenantId, keyId) {
  const apiKey = await ApiKey.findOne({ _id: keyId, tenant: tenantId });
  if (!apiKey) {
    throw new AppError('API key not found', 404, 'API_KEY_NOT_FOUND');
  }
  return apiKey;
}

export async function revokeApiKey(tenantId, keyId) {
  const apiKey = await findTenantKeyOrFail(tenantId, keyId);
  if (apiKey.status !== 'revoked') {
    apiKey.status = 'revoked';
    apiKey.revokedAt = new Date();
    await apiKey.save();
  }
  return apiKey;
}

export async function rotateApiKey(tenantId, userId, keyId) {
  const oldKey = await findTenantKeyOrFail(tenantId, keyId);
  const created = await createApiKey(tenantId, userId, {
    name: oldKey.name,
    expiresAt: oldKey.expiresAt ? oldKey.expiresAt.toISOString() : undefined,
  });

  oldKey.status = 'revoked';
  oldKey.revokedAt = new Date();
  await oldKey.save();

  return created;
}

export async function verifyApiKey(plainKey) {
  if (!plainKey || typeof plainKey !== 'string') {
    return null;
  }

  const parts = plainKey.split('_');
  // Format: fg_live_<prefix>_<secret>
  if (parts.length !== 4 || parts[0] !== 'fg' || parts[1] !== 'live') {
    return null;
  }

  const prefix = parts[2];
  const apiKey = await ApiKey.findOne({ prefix }).select('+keyHash');
  if (!apiKey || apiKey.status !== 'active') {
    return null;
  }

  if (apiKey.expiresAt && apiKey.expiresAt < new Date()) {
    return null;
  }

  const expected = Buffer.from(apiKey.keyHash, 'hex');
  const actual = Buffer.from(hashKey(plainKey), 'hex');
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return null;
  }

  apiKey.lastUsedAt = new Date();
  await apiKey.save();

  return apiKey;
}
