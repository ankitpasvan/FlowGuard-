import { AppError } from '../../common/errors/AppError.js';
import { Policy } from './policy.model.js';

export async function createPolicy(tenantId, userId, input) {
  const scopeId = input.scopeType === 'tenant' ? null : input.scopeId;
  const existing = await Policy.findOne({
    tenant: tenantId,
    scopeType: input.scopeType,
    scopeId,
  });

  if (existing) {
    throw new AppError(
      'A policy already exists for this scope; update it instead',
      409,
      'POLICY_EXISTS',
    );
  }

  return Policy.create({
    tenant: tenantId,
    createdBy: userId,
    scopeType: input.scopeType,
    scopeId,
    algorithm: input.algorithm,
    limit: input.limit,
    windowMs: input.windowMs,
    capacity: input.capacity || null,
    burst: input.burst || null,
  });
}

export async function listPolicies(tenantId) {
  return Policy.find({ tenant: tenantId }).sort({ createdAt: -1 });
}

async function findPolicyOrFail(tenantId, policyId) {
  const policy = await Policy.findOne({ _id: policyId, tenant: tenantId });
  if (!policy) {
    throw new AppError('Policy not found', 404, 'POLICY_NOT_FOUND');
  }
  return policy;
}

export async function updatePolicy(tenantId, policyId, input) {
  const policy = await findPolicyOrFail(tenantId, policyId);
  for (const field of ['algorithm', 'limit', 'windowMs', 'capacity', 'burst', 'status']) {
    if (input[field] !== undefined) policy[field] = input[field];
  }
  await policy.save();
  return policy;
}

export async function deletePolicy(tenantId, policyId) {
  const policy = await findPolicyOrFail(tenantId, policyId);
  await policy.deleteOne();
}
