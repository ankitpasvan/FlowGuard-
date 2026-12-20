import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate.js';
import { requireTenantRole } from '../../common/middleware/requireTenantRole.js';
import { validate } from '../../common/middleware/validate.js';
import { create, list, revoke, rotate } from './apiKey.controller.js';
import { createApiKeySchema } from './apiKey.validation.js';

const router = Router();

router.use(authenticate);

router.post(
  '/:tenantId/api-keys',
  requireTenantRole('owner', 'admin'),
  validate(createApiKeySchema),
  create,
);
router.get(
  '/:tenantId/api-keys',
  requireTenantRole('owner', 'admin', 'member'),
  list,
);
router.delete(
  '/:tenantId/api-keys/:keyId',
  requireTenantRole('owner', 'admin'),
  revoke,
);
router.post(
  '/:tenantId/api-keys/:keyId/rotate',
  requireTenantRole('owner', 'admin'),
  rotate,
);

export default router;
