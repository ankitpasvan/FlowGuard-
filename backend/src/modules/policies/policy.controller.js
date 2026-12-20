import { asyncHandler } from '../../common/utils/asyncHandler.js';
import {
  createPolicy,
  deletePolicy,
  listPolicies,
  updatePolicy,
} from './policy.service.js';

export const createPolicyHandler = asyncHandler(async (req, res) => {
  const policy = await createPolicy(req.tenantId, req.user.id, req.body);
  res.status(201).json({ success: true, data: { policy } });
});

export const listPoliciesHandler = asyncHandler(async (req, res) => {
  const policies = await listPolicies(req.tenantId);
  res.status(200).json({ success: true, data: { policies } });
});

export const updatePolicyHandler = asyncHandler(async (req, res) => {
  const policy = await updatePolicy(req.tenantId, req.params.policyId, req.body);
  res.status(200).json({ success: true, data: { policy } });
});

export const deletePolicyHandler = asyncHandler(async (req, res) => {
  await deletePolicy(req.tenantId, req.params.policyId);
  res.status(200).json({ success: true, data: { deleted: true } });
});
