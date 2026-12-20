import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate.js';
import { requireTenantRole } from '../../common/middleware/requireTenantRole.js';
import { validate } from '../../common/middleware/validate.js';
import {
  createRouteHandler,
  createServiceHandler,
  deleteRouteHandler,
  deleteServiceHandler,
  listRoutesHandler,
  listServicesHandler,
  updateRouteHandler,
  updateServiceHandler,
} from './registry.controller.js';
import {
  createRouteSchema,
  createServiceSchema,
  updateRouteSchema,
  updateServiceSchema,
} from './registry.validation.js';

const router = Router();

router.use(authenticate);

router.post(
  '/:tenantId/services',
  requireTenantRole('owner', 'admin'),
  validate(createServiceSchema),
  createServiceHandler,
);
router.get(
  '/:tenantId/services',
  requireTenantRole('owner', 'admin', 'member'),
  listServicesHandler,
);
router.patch(
  '/:tenantId/services/:serviceId',
  requireTenantRole('owner', 'admin'),
  validate(updateServiceSchema),
  updateServiceHandler,
);
router.delete(
  '/:tenantId/services/:serviceId',
  requireTenantRole('owner', 'admin'),
  deleteServiceHandler,
);

router.post(
  '/:tenantId/routes',
  requireTenantRole('owner', 'admin'),
  validate(createRouteSchema),
  createRouteHandler,
);
router.get(
  '/:tenantId/routes',
  requireTenantRole('owner', 'admin', 'member'),
  listRoutesHandler,
);
router.patch(
  '/:tenantId/routes/:routeId',
  requireTenantRole('owner', 'admin'),
  validate(updateRouteSchema),
  updateRouteHandler,
);
router.delete(
  '/:tenantId/routes/:routeId',
  requireTenantRole('owner', 'admin'),
  deleteRouteHandler,
);

export default router;
