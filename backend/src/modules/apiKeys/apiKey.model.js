import mongoose from 'mongoose';

const apiKeySchema = new mongoose.Schema(
  {
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    prefix: { type: String, required: true, unique: true, index: true },
    keyHash: { type: String, required: true, select: false },
    status: { type: String, enum: ['active', 'revoked'], default: 'active', index: true },
    expiresAt: { type: Date, default: null },
    lastUsedAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

apiKeySchema.set('toJSON', {
  transform(doc, ret) {
    delete ret.keyHash;
    return ret;
  },
});

export const ApiKey = mongoose.model('ApiKey', apiKeySchema);
