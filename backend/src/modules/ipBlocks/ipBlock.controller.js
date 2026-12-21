import { asyncHandler } from '../../common/utils/asyncHandler.js';
import { AuditLog } from '../audit/auditLog.model.js';
import {
  createIpBlock,
  listIpBlocks,
  revokeIpBlock,
} from './ipBlock.service.js';

export const createIpBlockHandler = asyncHandler(async (req, res) => {
  const block = await createIpBlock(req.tenantId, req.user.id, req.body);
  res.status(201).json({ success: true, data: { block } });
});

export const listIpBlocksHandler = asyncHandler(async (req, res) => {
  const blocks = await listIpBlocks(req.tenantId);
  res.status(200).json({ success: true, data: { blocks } });
});

export const revokeIpBlockHandler = asyncHandler(async (req, res) => {
  const block = await revokeIpBlock(req.tenantId, req.user.id, req.params.blockId);
  res.status(200).json({ success: true, data: { block } });
});

export const listAuditLogsHandler = asyncHandler(async (req, res) => {
  const logs = await AuditLog.find({ tenant: req.tenantId })
    .sort({ createdAt: -1 })
    .limit(100);
  res.status(200).json({ success: true, data: { logs } });
});
