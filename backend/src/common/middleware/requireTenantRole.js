import mongoose from 'mongoose';
import { AppError } from '../errors/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { Membership } from '../../modules/tenants/membership.model.js';

export function requireTenantRole(...allowedRoles) {
  return asyncHandler(async (req, res, next) => {
    const tenantId = req.params.tenantId || req.headers['x-tenant-id'];

    if (!tenantId || !mongoose.isValidObjectId(tenantId)) {
      throw new AppError('Valid tenant id is required', 400, 'TENANT_REQUIRED');
    }

    const membership = await Membership.findOne({
      tenant: tenantId,
      user: req.user.id,
    });

    if (!membership) {
      throw new AppError('You do not have access to this tenant', 403, 'TENANT_ACCESS_DENIED');
    }

    if (allowedRoles.length > 0 && !allowedRoles.includes(membership.role)) {
      throw new AppError('Your role cannot perform this action', 403, 'INSUFFICIENT_ROLE');
    }

    req.tenantId = tenantId;
    req.membership = membership;
    next();
  });
}
