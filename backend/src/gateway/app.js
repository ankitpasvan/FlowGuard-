import { createServiceApp, finalizeServiceApp } from '../common/createServiceApp.js';
import { asyncHandler } from '../common/utils/asyncHandler.js';
import { AppError } from '../common/errors/AppError.js';
import { env } from '../config/env.js';
import { ApiKeyVerifier } from './apiKeyVerifier.js';
import { proxyRequest } from './proxy.js';
import { SnapshotStore } from './snapshotStore.js';

export function createGatewayApp(options = {}) {
  const controlPlaneUrl = options.controlPlaneUrl || env.CONTROL_PLANE_URL;
  const internalToken = options.internalToken || env.INTERNAL_API_TOKEN;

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

  app.get('/gateway/status', (req, res) => {
    res.status(200).json({
      success: true,
      service: 'gateway',
      routeCount: snapshotStore.routes.length,
      snapshotGeneratedAt: snapshotStore.generatedAt,
      lastRefreshError: snapshotStore.lastRefreshError,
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

      req.log.info(
        {
          tenantId: verified.tenantId,
          route: route.name,
          service: route.serviceName,
          path: pathname,
        },
        'Proxying request',
      );

      proxyRequest(req, res, route, verified.tenantId);
    }),
  );

  finalizeServiceApp(app);

  return { app, log, snapshotStore, apiKeyVerifier };
}

const gateway = createGatewayApp();

export const app = gateway.app;
export const log = gateway.log;
export const snapshotStore = gateway.snapshotStore;
