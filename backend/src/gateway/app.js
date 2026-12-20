import { createServiceApp, finalizeServiceApp } from '../common/createServiceApp.js';
import { asyncHandler } from '../common/utils/asyncHandler.js';
import { AppError } from '../common/errors/AppError.js';
import { env } from '../config/env.js';
import { rateLimitHeaders } from '../rate-limit-core/policyEngine.js';
import { RedisRateLimiter } from '../rate-limit-core/redisLimiter.js';
import { ApiKeyVerifier } from './apiKeyVerifier.js';
import { proxyRequest } from './proxy.js';
import { getRedisClient } from './redisClient.js';
import { SnapshotStore } from './snapshotStore.js';

export function createGatewayApp(options = {}) {
  const controlPlaneUrl = options.controlPlaneUrl || env.CONTROL_PLANE_URL;
  const internalToken = options.internalToken || env.INTERNAL_API_TOKEN;
  const failMode = options.rateLimitFailMode || env.RATE_LIMIT_FAIL_MODE;

  const { app, log } = createServiceApp('gateway', {
    parseJson: false,
    rootInfo: false,
  });

  const snapshotStore = new SnapshotStore({ controlPlaneUrl, internalToken, log });
  const apiKeyVerifier = new ApiKeyVerifier({
    controlPlaneUrl,
    internalToken,
    cacheMs: options.apiKeyCacheMs || env.GATEWAY_API_KEY_CACHE_MS,
  });

  // Lazy Redis: client tabhi banta hai jab pehli request aaye.
  // Isse tests aur health checks bina Redis connection ke chal sakte hain.
  let redis = options.redisClient || null;
  function getRateLimiter() {
    if (!redis) redis = getRedisClient(log);
    return new RedisRateLimiter(redis);
  }

  app.get('/gateway/status', (req, res) => {
    res.status(200).json({
      success: true,
      service: 'gateway',
      routeCount: snapshotStore.routes.length,
      snapshotGeneratedAt: snapshotStore.generatedAt,
      lastRefreshError: snapshotStore.lastRefreshError,
      rateLimitFailMode: failMode,
      requestId: req.id,
    });
  });

  app.use(
    asyncHandler(async (req, res) => {
      const apiKey = req.headers['x-api-key'];
      if (!apiKey) {
        throw new AppError('API key is required', 401, 'API_KEY_REQUIRED');
      }

      const verified = await apiKeyVerifier.verify(String(apiKey));
      if (!verified) {
        throw new AppError('Invalid API key', 401, 'INVALID_API_KEY');
      }

      const pathname = new URL(req.originalUrl, 'http://gateway.local').pathname;
      const route = snapshotStore.matchRoute(verified.tenantId, req.method, pathname);

      if (!route) {
        throw new AppError('No route matched this request', 404, 'ROUTE_NOT_FOUND');
      }

      // Policy precedence: API key policy overrides route/tenant/plan policy.
      const policy = verified.apiKeyPolicy || route.policy;
      const identityKey = `${verified.tenantId}:${verified.apiKeyId}:${route.routeId}`;
      let decisionHeaders = {};

      try {
        if (policy) {
          const decision = await getRateLimiter().check(policy, identityKey);
          decisionHeaders = rateLimitHeaders(decision);

          if (!decision.allowed) {
            res.set(decisionHeaders);
            throw new AppError(
              'Rate limit exceeded. Try again later.',
              429,
              'RATE_LIMIT_EXCEEDED',
            );
          }
        }

        const monthlyQuota = verified.monthlyQuota ?? route.monthlyQuota;
        if (monthlyQuota) {
          const quota = await getRateLimiter().checkMonthlyQuota(
            `${verified.tenantId}:${verified.apiKeyId}`,
            monthlyQuota,
          );
          if (!quota.allowed) {
            res.set(rateLimitHeaders(quota));
            throw new AppError(
              'Monthly quota exceeded for this plan.',
              429,
              'QUOTA_EXCEEDED',
            );
          }
        }
      } catch (error) {
        if (error instanceof AppError) {
          throw error;
        }
        // Redis unavailable: fail-open keeps traffic flowing (default),
        // fail-closed protects backend at the cost of availability.
        req.log.error({ err: error, failMode }, 'Rate limiter unavailable');
        if (failMode === 'closed') {
          throw new AppError(
            'Rate limiter unavailable',
            503,
            'RATE_LIMITER_UNAVAILABLE',
          );
        }
        decisionHeaders['X-RateLimit-Mode'] = 'fail-open';
      }

      req.log.info(
        {
          tenantId: verified.tenantId,
          route: route.name,
          service: route.serviceName,
          path: pathname,
          policySource: verified.apiKeyPolicy ? 'api-key' : route.policySource,
        },
        'Proxying request',
      );

      proxyRequest(req, res, route, verified.tenantId, decisionHeaders);
    }),
  );

  finalizeServiceApp(app);

  return { app, log, snapshotStore, apiKeyVerifier, getRateLimiter };
}

const gateway = createGatewayApp();

export const app = gateway.app;
export const log = gateway.log;
export const snapshotStore = gateway.snapshotStore;
