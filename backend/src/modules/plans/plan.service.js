import { Plan } from './plan.model.js';

export const DEFAULT_PLANS = [
  { name: 'Free', slug: 'free', priceMonthlyInr: 0, requestsPerMinute: 60, monthlyQuota: 10000 },
  { name: 'Basic', slug: 'basic', priceMonthlyInr: 499, requestsPerMinute: 300, monthlyQuota: 100000 },
  { name: 'Premium', slug: 'premium', priceMonthlyInr: 1499, requestsPerMinute: 1000, monthlyQuota: 1000000 },
  { name: 'Enterprise', slug: 'enterprise', priceMonthlyInr: 4999, requestsPerMinute: 5000, monthlyQuota: 10000000 },
];

export async function seedPlans() {
  for (const plan of DEFAULT_PLANS) {
    await Plan.findOneAndUpdate({ slug: plan.slug }, plan, {
      upsert: true,
      returnDocument: 'after',
      setDefaultsOnInsert: true,
    });
  }
  return Plan.find().sort({ priceMonthlyInr: 1 });
}

export async function listPlans() {
  return Plan.find().sort({ priceMonthlyInr: 1 });
}
