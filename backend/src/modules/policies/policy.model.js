import mongoose from 'mongoose';

const policySchema = new mongoose.Schema(
  {
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    scopeType: {
      type: String,
      enum: ['tenant', 'route', 'apiKey'],
      required: true,
      index: true,
    },
    scopeId: { type: String, default: null, index: true },
    algorithm: {
      type: String,
      enum: ['token-bucket', 'fixed-window', 'sliding-window', 'leaky-bucket'],
      required: true,
    },
    limit: { type: Number, required: true, min: 1 },
    windowMs: { type: Number, required: true, min: 100 },
    capacity: { type: Number, default: null },
    burst: { type: Number, default: null },
    status: { type: String, enum: ['active', 'disabled'], default: 'active', index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

policySchema.index({ tenant: 1, scopeType: 1, scopeId: 1 }, { unique: true });

export const Policy = mongoose.model('Policy', policySchema);

export function policyToPlain(policy) {
  if (!policy) return null;
  return {
    id: policy._id.toString(),
    algorithm: policy.algorithm,
    limit: policy.limit,
    windowMs: policy.windowMs,
    capacity: policy.capacity,
    burst: policy.burst,
    scopeType: policy.scopeType,
    scopeId: policy.scopeId,
  };
}
