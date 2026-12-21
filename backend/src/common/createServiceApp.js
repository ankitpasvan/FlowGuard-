import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from '../config/env.js';
import { createHealthRouter } from './createHealthRouter.js';
import { createServiceLogger } from './logger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { metricsHandler, metricsMiddleware } from './metrics.js';
import { requestId } from './middleware/requestId.js';

export function createServiceApp(service, options = {}) {
  const { parseJson = true, rootInfo = true, phase = 10 } = options;
  const app = express();
  const log = createServiceLogger(service);

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: env.FRONTEND_URL }));
  if (parseJson) {
    app.use(express.json({ limit: '1mb' }));
  }
  app.use(requestId);
  app.use((req, res, next) => {
    req.log = log.child({ requestId: req.id });
    req.log.info({ method: req.method, url: req.originalUrl }, 'Incoming request');
    next();
  });

  app.use(metricsMiddleware(service));
  app.get('/metrics', metricsHandler());
  app.use(createHealthRouter(service, { phase, rootInfo }));

  return { app, log };
}

export function finalizeServiceApp(app) {
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
