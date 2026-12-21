import { createServiceApp, finalizeServiceApp } from '../common/createServiceApp.js';
import { asyncHandler } from '../common/utils/asyncHandler.js';
import { AppError } from '../common/errors/AppError.js';
import { circuitOpenTotal, ipBlockedTotal, rateLimitedTotal } from '../common/metrics.js';
import { env } from '../config/env.js';
import { rateLimitHeaders } from '../rate-limit-core/policyEngine.js';
import { RedisRateLimiter } from '../rate-limit-core/redisLimiter.js';
import { randomUUID } from 'node:crypto';
import { AbuseTracker } from './abuseTracker.js';
import { AdaptiveLimiter } from './adaptiveLimiter.js';
import { AnalyticsProducer } from './analyticsProducer.js';
import { CircuitBreaker } from './circuitBreaker.js';
import { ApiKeyVerifier } from './apiKeyVerifier.js';
import { getClientIp } from './clientIp.js';
import { proxyRequest } from './proxy.js';
import { getRedisClient } from './redisClient.js';
import { SnapshotStore } from './snapshotStore.js';

export function createGatewayApp(options = {}) {
  const controlPlaneUrl = options.controlPlaneUrl || env.CONTROL_PLANE_URL;
  const internalToken = options.internalToken || env.INTERNAL_API_TOKEN;
  const failMode = options.rateLimitFailMode || env.RATE_LIMIT_FAIL_MODE;
  const trustedProxyHops = options.trustedProxyHops ?? env.TRUST_PROXY_HOPS;
  const abuseConfig = options.abuseConfig || {
    windowMs: env.ABUSE_WINDOW_MS,
    invalidKeyThreshold: env.ABUSE_INVALID_KEY_THRESHOLD,
    rateViolationThreshold: env.ABUSE_RATE_VIOLATION_THRESHOLD,
    blockTtlMs: env.ABUSE_BLOCK_TTL_MS,
  };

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
  function getRedis() {
    if (!redis) redis = getRedisClient(log);
    return redis;
  }
  function getRateLimiter() {
    return new RedisRateLimiter(getRedis());
  }
  function getAbuseTracker() {
    return new AbuseTracker(getRedis(), abuseConfig);
  }
  const circuitBreakers = new Map();
  const adaptiveLimiters = new Map();
  function getCircuitBreaker(serviceId) {
    if (!circuitBreakers.has(serviceId)) {
      circuitBreakers.set(
        serviceId,
        new CircuitBreaker(
          options.circuitBreakerConfig || {
            failureThreshold: env.CIRCUIT_FAILURE_THRESHOLD,
            resetTimeoutMs: env.CIRCUIT_RESET_TIMEOUT_MS,
          },
        ),
      );
    }
    return circuitBreakers.get(serviceId);
  }
  function getAdaptiveLimiter(serviceId) {
    if (!adaptiveLimiters.has(serviceId)) {
      adaptiveLimiters.set(
        serviceId,
        new AdaptiveLimiter(
          options.adaptiveConfig || {
            highLatencyMs: env.ADAPTIVE_HIGH_LATENCY_MS,
            criticalLatencyMs: env.ADAPTIVE_CRITICAL_LATENCY_MS,
          },
        ),
      );
    }
    return adaptiveLimiters.get(serviceId);
  }

  const analyticsProducer =
    options.analyticsProducer || new AnalyticsProducer({ log });
  function publishTrafficEvent(fields) {
    analyticsProducer.publish({
      eventId: randomUUID(),
      timestamp: new Date().toISOString(),
      ...fields,
    });
  }
  async function sendAudit(entry) {
    try {
      await fetch(`${controlPlaneUrl}/internal/audit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-internal-token': internalToken,
        },
        body: JSON.stringify(entry),
      });
    } catch {
      // Audit delivery failure must never break traffic.
    }
  }

  app.get('/gateway/status', (req, res) => {
    res.status(200).json({
      success: true,
      service: 'gateway',
      routeCount: snapshotStore.routes.length,
      snapshotGeneratedAt: snapshotStore.generatedAt,
      lastRefreshError: snapshotStore.lastRefreshError,
      rateLimitFailMode: failMode,
      circuits: Object.fromEntries(
        [...circuitBreakers.entries()].map(([id, breaker]) => [id, breaker.snapshot()]),
      ),
      adaptive: Object.fromEntries(
        [...adaptiveLimiters.entries()].map(([id, limiter]) => [id, limiter.snapshot()]),
      ),
      requestId: req.id,
    });
  });

  app.use(
    asyncHandler(async (req, res) => {
      const startedAt = Date.now();
      const clientIp = getClientIp(req, trustedProxyHops);

      // Global auto-block (invalid key abuse) sabse pehle check hota hai.
      try {
        const abuse = getAbuseTracker();
        await getRateLimiter().ensureConnected();
        if (await abuse.isGloballyBlocked(clientIp)) {
          ipBlockedTotal.inc();
          throw new AppError('Your IP has been blocked', 403, 'IP_BLOCKED');
        }
      } catch (error) {
        if (error instanceof AppError) throw error;
        req.log.error({ err: error }, 'Abuse check unavailable, continuing');
      }

      const apiKey = req.headers['x-api-key'];
      if (!apiKey) {
        throw new AppError('API key is required', 401, 'API_KEY_REQUIRED');
      }

      const verified = await apiKeyVerifier.verify(String(apiKey));
      if (!verified) {
        try {
          const blocked = await getAbuseTracker().recordInvalidKeyAttempt(clientIp);
          if (blocked) {
            req.log.warn({ clientIp }, 'IP auto-blocked for invalid API key abuse');
            sendAudit({
              action: 'ip_block.auto_global',
              ip: clientIp,
              metadata: { reason: 'invalid-api-key-abuse' },
            });
          }
        } catch (error) {
          req.log.error({ err: error }, 'Abuse recording failed');
        }
        throw new AppError('Invalid API key', 401, 'INVALID_API_KEY');
      }

      // Manual tenant block (snapshot) + auto tenant block (Redis).
      if (snapshotStore.isIpBlocked(verified.tenantId, clientIp)) {
        publishTrafficEvent({
          tenantId: verified.tenantId,
          apiKeyId: verified.apiKeyId,
          routeId: 'blocked',
          method: req.method,
          path: req.originalUrl,
          statusCode: 403,
          latencyMs: Date.now() - startedAt,
          ip: clientIp,
        });
        ipBlockedTotal.inc();
          throw new AppError('Your IP has been blocked', 403, 'IP_BLOCKED');
      }
      try {
        if (await getAbuseTracker().isTenantBlocked(verified.tenantId, clientIp)) {
          ipBlockedTotal.inc();
          throw new AppError('Your IP has been blocked', 403, 'IP_BLOCKED');
        }
      } catch (error) {
        if (error instanceof AppError) throw error;
        req.log.error({ err: error }, 'Tenant block check unavailable, continuing');
      }

      const pathname = new URL(req.originalUrl, 'http://gateway.local').pathname;
      const route = snapshotStore.matchRoute(verified.tenantId, req.method, pathname);

      if (!route) {
        throw new AppError('No route matched this request', 404, 'ROUTE_NOT_FOUND');
      }

      const breaker = getCircuitBreaker(route.serviceId);
      if (!breaker.canRequest()) {
        res.set('Retry-After', String(Math.ceil(breaker.retryAfterMs() / 1000)));
        publishTrafficEvent({
          tenantId: verified.tenantId,
          apiKeyId: verified.apiKeyId,
          routeId: route.routeId,
          routeName: route.name,
          method: req.method,
          path: pathname,
          statusCode: 503,
          latencyMs: Date.now() - startedAt,
          ip: clientIp,
        });
        circuitOpenTotal.inc();
        throw new AppError(
          'Backend service is temporarily unavailable (circuit open)',
          503,
          'CIRCUIT_OPEN',
        );
      }
      const adaptive = getAdaptiveLimiter(route.serviceId);

      // Policy precedence: API key policy overrides route/tenant/plan policy.
      const basePolicy = verified.apiKeyPolicy || route.policy;
      const policy = basePolicy
        ? { ...basePolicy, limit: adaptive.effectiveLimit(basePolicy.limit) }
        : basePolicy;
      const identityKey = `${verified.tenantId}:${verified.apiKeyId}:${route.routeId}`;
      let decisionHeaders = { 'X-FlowGuard-Adaptive-State': adaptive.state };

      try {
        if (policy) {
          const decision = await getRateLimiter().check(policy, identityKey);
          decisionHeaders = { ...decisionHeaders, ...rateLimitHeaders(decision) };

          if (!decision.allowed) {
            res.set(decisionHeaders);
            try {
              const blocked = await getAbuseTracker().recordRateLimitViolation(
                verified.tenantId,
                clientIp,
              );
              if (blocked) {
                req.log.warn(
                  { clientIp, tenantId: verified.tenantId },
                  'IP auto-blocked for rate limit abuse',
                );
                sendAudit({
                  tenantId: verified.tenantId,
                  action: 'ip_block.auto_tenant',
                  ip: clientIp,
                  metadata: { reason: 'rate-limit-abuse' },
                });
              }
            } catch (error) {
              req.log.error({ err: error }, 'Abuse recording failed');
            }
            publishTrafficEvent({
              tenantId: verified.tenantId,
              apiKeyId: verified.apiKeyId,
              routeId: route.routeId,
              routeName: route.name,
              method: req.method,
              path: pathname,
              statusCode: 429,
              latencyMs: Date.now() - startedAt,
              ip: clientIp,
            });
            rateLimitedTotal.inc();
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
            rateLimitedTotal.inc();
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

      proxyRequest(req, res, route, verified.tenantId, decisionHeaders, (statusCode) => {
        const latencyMs = Date.now() - startedAt;
        if (statusCode >= 500) breaker.recordFailure();
        else breaker.recordSuccess();
        adaptive.record(latencyMs, statusCode >= 500);
        publishTrafficEvent({
          tenantId: verified.tenantId,
          apiKeyId: verified.apiKeyId,
          routeId: route.routeId,
          routeName: route.name,
          method: req.method,
          path: pathname,
          statusCode,
          latencyMs,
          ip: clientIp,
        });
      });
    }),
  );

  finalizeServiceApp(app);

  return { app, log, snapshotStore, apiKeyVerifier, getRateLimiter };
}

const gateway = createGatewayApp();

export const app = gateway.app;
export const log = gateway.log;
export const snapshotStore = gateway.snapshotStore;
