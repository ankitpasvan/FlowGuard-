import { randomBytes } from 'node:crypto';
import { AppError } from '../../common/errors/AppError.js';
import { User } from '../auth/user.model.js';
import { Membership } from './membership.model.js';
import { Tenant } from './tenant.model.js';

function slugify(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'tenant';
}

export async function createTenant(userId, { name }) {
  let slug = slugify(name);
  if (await Tenant.exists({ slug })) {
    slug = `${slug}-${randomBytes(3).toString('hex')}`;
  }

  const tenant = await Tenant.create({ name, slug, createdBy: userId });
  const membership = await Membership.create({
    tenant: tenant._id,
    user: userId,
    role: 'owner',
  });

  return { tenant, role: membership.role };
}

export async function listMyTenants(userId) {
  const memberships = await Membership.find({ user: userId }).populate('tenant');
  return memberships
    .filter((membership) => membership.tenant)
    .map((membership) => ({ tenant: membership.tenant, role: membership.role }));
}

export async function getTenant(tenantId) {
  const tenant = await Tenant.findById(tenantId);
  if (!tenant) {
    throw new AppError('Tenant not found', 404, 'TENANT_NOT_FOUND');
  }
  return tenant;
}

export async function listMembers(tenantId) {
  return Membership.find({ tenant: tenantId })
    .populate('user', 'name email')
    .sort({ createdAt: 1 });
}

export async function addMember(tenantId, { email, role }) {
  const user = await User.findOne({ email });
  if (!user) {
    throw new AppError('No registered user found with this email', 404, 'USER_NOT_FOUND');
  }

  const existing = await Membership.findOne({ tenant: tenantId, user: user._id });
  if (existing) {
    throw new AppError('User is already a member of this tenant', 409, 'MEMBER_EXISTS');
  }

  const membership = await Membership.create({ tenant: tenantId, user: user._id, role });
  return membership.populate('user', 'name email');
}

async function findMemberOrFail(tenantId, userId) {
  const membership = await Membership.findOne({ tenant: tenantId, user: userId });
  if (!membership) {
    throw new AppError('Member not found in this tenant', 404, 'MEMBER_NOT_FOUND');
  }
  if (membership.role === 'owner') {
    throw new AppError('Tenant owner cannot be changed or removed', 403, 'OWNER_PROTECTED');
  }
  return membership;
}

export async function updateMemberRole(tenantId, userId, role) {
  const membership = await findMemberOrFail(tenantId, userId);
  membership.role = role;
  await membership.save();
  return membership.populate('user', 'name email');
}

export async function removeMember(tenantId, userId) {
  const membership = await findMemberOrFail(tenantId, userId);
  await membership.deleteOne();
}
