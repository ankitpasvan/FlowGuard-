import mongoose from 'mongoose';

const ipBlockSchema = new mongoose.Schema(
  {
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    ip: { type: String, required: true, index: true },
    reason: { type: String, default: '' },
    source: { type: String, enum: ['manual', 'auto'], default: 'manual' },
    status: { type: String, enum: ['active', 'revoked'], default: 'active', index: true },
    expiresAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    revokedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export const IpBlock = mongoose.model('IpBlock', ipBlockSchema);
