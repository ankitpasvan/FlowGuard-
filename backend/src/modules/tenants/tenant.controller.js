import { asyncHandler } from '../../common/utils/asyncHandler.js';
import {
  addMember,
  createTenant,
  getTenant,
  listMembers,
  listMyTenants,
  removeMember,
  updateMemberRole,
} from './tenant.service.js';

export const create = asyncHandler(async (req, res) => {
  const result = await createTenant(req.user.id, req.body);
  res.status(201).json({ success: true, data: result });
});

export const listMine = asyncHandler(async (req, res) => {
  const tenants = await listMyTenants(req.user.id);
  res.status(200).json({ success: true, data: { tenants } });
});

export const getOne = asyncHandler(async (req, res) => {
  const tenant = await getTenant(req.tenantId);
  res.status(200).json({
    success: true,
    data: { tenant, role: req.membership.role },
  });
});

export const members = asyncHandler(async (req, res) => {
  const result = await listMembers(req.tenantId);
  res.status(200).json({ success: true, data: { members: result } });
});

export const add = asyncHandler(async (req, res) => {
  const membership = await addMember(req.tenantId, req.body);
  res.status(201).json({ success: true, data: { membership } });
});

export const updateRole = asyncHandler(async (req, res) => {
  const membership = await updateMemberRole(
    req.tenantId,
    req.params.userId,
    req.body.role,
  );
  res.status(200).json({ success: true, data: { membership } });
});

export const remove = asyncHandler(async (req, res) => {
  await removeMember(req.tenantId, req.params.userId);
  res.status(200).json({ success: true, data: { removed: true } });
});
