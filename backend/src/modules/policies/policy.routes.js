import { Router } from 'express';
import { authenticate } from '../../common/middleware/authenticate.js';
import { requireTenantRole } from '../../common/middleware/requireTenantRole.js';
import { validate } from '../../common/middleware/validate.js';
import {
  createPolicyHandler,
  deletePolicyHandler,
  listPoliciesHandler,
  updatePolicyHandler,
} from './policy.controller.js';
import { createPolicySchema, updatePolicySchema } from './policy.validation.js';

const router = Router();

router.use(authenticate);

router.post(
  '/:tenantId/policies',
  requireTenantRole('owner', 'admin'),
  validate(createPolicySchema),
  createPolicyHandler,
);
router.get(
  '/:tenantId/policies',
  requireTenantRole('owner', 'admin', 'member'),
  listPoliciesHandler,
);
router.patch(
  '/:tenantId/policies/:policyId',
  requireTenantRole('owner', 'admin'),
  validate(updatePolicySchema),
  updatePolicyHandler,
);
router.delete(
  '/:tenantId/policies/:policyId',
  requireTenantRole('owner', 'admin'),
  deletePolicyHandler,
);

export default router;
