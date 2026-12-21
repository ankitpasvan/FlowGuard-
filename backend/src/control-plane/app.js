import swaggerUi from 'swagger-ui-express';
import { createServiceApp, finalizeServiceApp } from '../common/createServiceApp.js';
import { openApiSpec } from '../docs/openapi.js';
import apiKeyRoutes from '../modules/apiKeys/apiKey.routes.js';
import authRoutes from '../modules/auth/auth.routes.js';
import internalRoutes from '../modules/internal/internal.routes.js';
import planRoutes from '../modules/plans/plan.routes.js';
import policyRoutes from '../modules/policies/policy.routes.js';
import ipBlockRoutes from '../modules/ipBlocks/ipBlock.routes.js';
import analyticsRoutes from '../modules/analytics/analytics.routes.js';
import registryRoutes from '../modules/registry/registry.routes.js';
import tenantRoutes from '../modules/tenants/tenant.routes.js';

const { app, log } = createServiceApp('control-plane');

app.get('/api/openapi.json', (req, res) => {
  res.status(200).json(openApiSpec);
});
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/tenants', tenantRoutes);
app.use('/api/v1/tenants', apiKeyRoutes);
app.use('/api/v1/tenants', registryRoutes);
app.use('/api/v1/tenants', policyRoutes);
app.use('/api/v1/tenants', ipBlockRoutes);
app.use('/api/v1/tenants', analyticsRoutes);
app.use('/api/v1/plans', planRoutes);
app.use('/internal', internalRoutes);

finalizeServiceApp(app);

export { app, log };
