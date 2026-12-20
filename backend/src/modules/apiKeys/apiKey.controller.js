import { asyncHandler } from '../../common/utils/asyncHandler.js';
import {
  createApiKey,
  listApiKeys,
  revokeApiKey,
  rotateApiKey,
} from './apiKey.service.js';

export const create = asyncHandler(async (req, res) => {
  const { apiKey, plainKey } = await createApiKey(req.tenantId, req.user.id, req.body);
  res.status(201).json({
    success: true,
    data: {
      apiKey,
      plainKey,
      warning: 'Save this API key now. It will not be shown again.',
    },
  });
});

export const list = asyncHandler(async (req, res) => {
  const apiKeys = await listApiKeys(req.tenantId);
  res.status(200).json({ success: true, data: { apiKeys } });
});

export const revoke = asyncHandler(async (req, res) => {
  const apiKey = await revokeApiKey(req.tenantId, req.params.keyId);
  res.status(200).json({ success: true, data: { apiKey } });
});

export const rotate = asyncHandler(async (req, res) => {
  const { apiKey, plainKey } = await rotateApiKey(
    req.tenantId,
    req.user.id,
    req.params.keyId,
  );
  res.status(201).json({
    success: true,
    data: {
      apiKey,
      plainKey,
      warning: 'Save this API key now. It will not be shown again.',
    },
  });
});
