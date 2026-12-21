import { timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { env } from '../../config/env.js';
import { AppError } from '../../common/errors/AppError.js';
import { asyncHandler } from '../../common/utils/asyncHandler.js';
import { verifyApiKey } from '../apiKeys/apiKey.service.js';
import { Plan } from '../plans/plan.model.js';
import { Policy, policyToPlain } from '../policies/policy.model.js';
import { Tenant } from '../tenants/tenant.model.js';
import { writeAudit } from '../audit/auditLog.model.js';
import { listActiveIpBlocks } from '../ipBlocks/ipBlock.service.js';
import { buildRouteSnapshot } from '../registry/registry.service.js';

const router = Router();

function requireInternalToken(req, res, next) {
  const provided = req.headers['x-internal-token'] || '';
  const expected = env.INTERNAL_API_TOKEN;
  const providedBuffer = Buffer.from(String(provided));
  const expectedBuffer = Buffer.from(expected);

  if (
    providedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    return next(new AppError('Internal access denied', 403, 'INTERNAL_FORBIDDEN'));
  }

  return next();
}

router.use(requireInternalToken);

router.get(
  '/route-snapshot',
  asyncHandler(async (req, res) => {
    const [routes, blocks] = await Promise.all([
      buildRouteSnapshot(),
      listActiveIpBlocks(),
    ]);
    res.status(200).json({
      success: true,
      data: {
        routes,
        ipBlocks: blocks.map((block) => ({
          tenantId: block.tenant.toString(),
          ip: block.ip,
          expiresAt: block.expiresAt,
        })),
        generatedAt: new Date().toISOString(),
      },
    });
  }),
);

router.post(
  '/verify-api-key',
  asyncHandler(async (req, res) => {
    const apiKey = await verifyApiKey(req.body?.apiKey);
    if (!apiKey) {
      throw new AppError('Invalid API key', 401, 'INVALID_API_KEY');
    }

    const [apiKeyPolicy, tenant] = await Promise.all([
      Policy.findOne({
        tenant: apiKey.tenant,
        scopeType: 'apiKey',
        scopeId: apiKey._id.toString(),
        status: 'active',
      }),
      Tenant.findById(apiKey.tenant),
    ]);
    const plan = tenant ? await Plan.findOne({ slug: tenant.plan }) : null;

    res.status(200).json({
      success: true,
      data: {
        tenantId: apiKey.tenant.toString(),
        apiKeyId: apiKey._id.toString(),
        prefix: apiKey.prefix,
        apiKeyPolicy: policyToPlain(apiKeyPolicy),
        monthlyQuota: plan ? plan.monthlyQuota : null,
      },
    });
  }),
);

router.post(
  '/audit',
  requireInternalToken,
  asyncHandler(async (req, res) => {
    await writeAudit({
      tenant: req.body.tenantId || null,
      action: req.body.action,
      targetType: req.body.targetType || null,
      targetId: req.body.targetId || null,
      ip: req.body.ip || null,
      metadata: req.body.metadata || {},
    });
    res.status(201).json({ success: true });
  }),
);

export default router;
