import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate.js';
import { requireTenantRole } from '../../common/middleware/requireTenantRole.js';
import { summaryHandler, timeseriesHandler } from './analytics.controller.js';

const router = Router();

router.use(authenticate);

router.get(
  '/:tenantId/analytics/summary',
  requireTenantRole('owner', 'admin', 'member'),
  summaryHandler,
);
router.get(
  '/:tenantId/analytics/timeseries',
  requireTenantRole('owner', 'admin', 'member'),
  timeseriesHandler,
);

export default router;
