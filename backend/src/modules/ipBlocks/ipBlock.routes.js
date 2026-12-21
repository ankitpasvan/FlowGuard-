import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate.js';
import { requireTenantRole } from '../../common/middleware/requireTenantRole.js';
import { validate } from '../../common/middleware/validate.js';
import {
  createIpBlockHandler,
  listAuditLogsHandler,
  listIpBlocksHandler,
  revokeIpBlockHandler,
} from './ipBlock.controller.js';
import { createIpBlockSchema } from './ipBlock.validation.js';

const router = Router();

router.use(authenticate);

router.post(
  '/:tenantId/ip-blocks',
  requireTenantRole('owner', 'admin'),
  validate(createIpBlockSchema),
  createIpBlockHandler,
);
router.get(
  '/:tenantId/ip-blocks',
  requireTenantRole('owner', 'admin', 'member'),
  listIpBlocksHandler,
);
router.delete(
  '/:tenantId/ip-blocks/:blockId',
  requireTenantRole('owner', 'admin'),
  revokeIpBlockHandler,
);
router.get(
  '/:tenantId/audit-logs',
  requireTenantRole('owner', 'admin'),
  listAuditLogsHandler,
);

export default router;
