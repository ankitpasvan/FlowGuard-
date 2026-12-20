import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate.js';
import { requireTenantRole } from '../../common/middleware/requireTenantRole.js';
import { validate } from '../../common/middleware/validate.js';
import {
  add,
  create,
  getOne,
  listMine,
  members,
  remove,
  updateRole,
} from './tenant.controller.js';
import {
  addMemberSchema,
  createTenantSchema,
  updateMemberRoleSchema,
} from './tenant.validation.js';

const router = Router();

router.use(authenticate);

router.post('/', validate(createTenantSchema), create);
router.get('/', listMine);
router.get(
  '/:tenantId',
  requireTenantRole('owner', 'admin', 'member', 'viewer'),
  getOne,
);
router.get(
  '/:tenantId/members',
  requireTenantRole('owner', 'admin', 'member', 'viewer'),
  members,
);
router.post(
  '/:tenantId/members',
  requireTenantRole('owner', 'admin'),
  validate(addMemberSchema),
  add,
);
router.patch(
  '/:tenantId/members/:userId',
  requireTenantRole('owner', 'admin'),
  validate(updateMemberRoleSchema),
  updateRole,
);
router.delete(
  '/:tenantId/members/:userId',
  requireTenantRole('owner', 'admin'),
  remove,
);

export default router;
