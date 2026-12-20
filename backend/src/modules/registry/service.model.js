import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    baseUrl: { type: String, required: true, trim: true },
    timeoutMs: { type: Number, default: 10000, min: 100, max: 120000 },
    status: { type: String, enum: ['active', 'disabled'], default: 'active', index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

serviceSchema.index({ tenant: 1, name: 1 }, { unique: true });

export const Service = mongoose.model('Service', serviceSchema);
