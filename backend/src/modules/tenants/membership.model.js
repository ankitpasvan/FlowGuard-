import mongoose from 'mongoose';

export const TENANT_ROLES = ['owner', 'admin', 'member', 'viewer'];

const membershipSchema = new mongoose.Schema(
  {
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: TENANT_ROLES, required: true },
  },
  { timestamps: true },
);

membershipSchema.index({ tenant: 1, user: 1 }, { unique: true });

export const Membership = mongoose.model('Membership', membershipSchema);
