import { asyncHandler } from '../../common/utils/asyncHandler.js';
import { listPlans } from './plan.service.js';

export const list = asyncHandler(async (req, res) => {
  const plans = await listPlans();
  res.status(200).json({ success: true, data: { plans } });
});
