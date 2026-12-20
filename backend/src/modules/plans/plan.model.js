import mongoose from 'mongoose';

const planSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    priceMonthlyInr: { type: Number, required: true, min: 0 },
    requestsPerMinute: { type: Number, required: true, min: 1 },
    monthlyQuota: { type: Number, required: true, min: 1 },
  },
  { timestamps: true },
);

export const Plan = mongoose.model('Plan', planSchema);
