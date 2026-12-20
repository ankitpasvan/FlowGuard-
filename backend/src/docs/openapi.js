export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'FlowGuard Control Plane API',
    version: '0.2.0',
    description: 'Phase 2: authentication, tenants, RBAC, API keys and plans.',
  },
  servers: [{ url: 'http://localhost:4001' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
  },
  paths: {
    '/health': {
      get: { summary: 'Health check', responses: { 200: { description: 'OK' } } },
    },
    '/api/v1/auth/register': {
      post: { summary: 'Register user', responses: { 201: { description: 'Created' } } },
    },
    '/api/v1/auth/login': {
      post: { summary: 'Login user', responses: { 200: { description: 'OK' } } },
    },
    '/api/v1/auth/me': {
      get: {
        summary: 'Current user',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'OK' } },
      },
    },
    '/api/v1/tenants': {
      post: {
        summary: 'Create tenant',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Created' } },
      },
      get: {
        summary: 'List my tenants',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'OK' } },
      },
    },
    '/api/v1/tenants/{tenantId}/api-keys': {
      post: {
        summary: 'Create API key (plain key shown once)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'tenantId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 201: { description: 'Created' } },
      },
      get: {
        summary: 'List API keys (hash never returned)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'tenantId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'OK' } },
      },
    },
    '/api/v1/plans': {
      get: {
        summary: 'List subscription plans',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'OK' } },
      },
    },
  },
};
