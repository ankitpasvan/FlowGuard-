import { AppError } from '../../common/errors/AppError.js';
import { writeAudit } from '../audit/auditLog.model.js';
import { IpBlock } from './ipBlock.model.js';

export async function createIpBlock(tenantId, userId, input) {
  const existing = await IpBlock.findOne({
    tenant: tenantId,
    ip: input.ip,
    status: 'active',
    $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
  });

  if (existing) {
    throw new AppError('This IP is already blocked', 409, 'IP_ALREADY_BLOCKED');
  }

  const block = await IpBlock.create({
    tenant: tenantId,
    ip: input.ip,
    reason: input.reason || '',
    source: 'manual',
    createdBy: userId,
    expiresAt: input.durationMinutes
      ? new Date(Date.now() + input.durationMinutes * 60000)
      : null,
  });

  await writeAudit({
    tenant: tenantId,
    actor: userId,
    action: 'ip_block.created',
    targetType: 'ipBlock',
    targetId: block._id.toString(),
    ip: input.ip,
    metadata: { reason: block.reason, expiresAt: block.expiresAt },
  });

  return block;
}

export async function listIpBlocks(tenantId) {
  return IpBlock.find({ tenant: tenantId }).sort({ createdAt: -1 }).limit(200);
}

export async function revokeIpBlock(tenantId, userId, blockId) {
  const block = await IpBlock.findOne({ _id: blockId, tenant: tenantId });
  if (!block) {
    throw new AppError('IP block not found', 404, 'IP_BLOCK_NOT_FOUND');
  }

  block.status = 'revoked';
  block.revokedBy = userId;
  block.revokedAt = new Date();
  await block.save();

  await writeAudit({
    tenant: tenantId,
    actor: userId,
    action: 'ip_block.revoked',
    targetType: 'ipBlock',
    targetId: block._id.toString(),
    ip: block.ip,
  });

  return block;
}

export async function listActiveIpBlocks() {
  return IpBlock.find({
    status: 'active',
    $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
  });
}
