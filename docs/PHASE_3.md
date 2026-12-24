# Phase 3 - API Gateway Core & Routing

Implemented:
- Service registry per tenant (name, baseUrl, timeout, status)
- Route registry per tenant (pathPrefix, methods, stripPrefix, status)
- RBAC: owner/admin can write registry, member can read, viewer cannot
- Internal control-plane endpoints protected by INTERNAL_API_TOKEN:
  - GET /internal/route-snapshot
  - POST /internal/verify-api-key
- Gateway data plane:
  - Requires x-api-key header
  - Verifies API key through control plane with short in-memory cache
  - Matches tenant route by longest path prefix and method
  - Streams request/response body to upstream (no JSON body parsing in gateway)
  - Strips prefix when configured
  - Adds x-request-id, x-tenant-id, x-forwarded-* headers
  - Does not forward x-api-key to upstream
  - 401 invalid/missing key, 404 no route, 502 upstream unavailable, 504 timeout
  - GET /gateway/status shows cached route count and snapshot time
- Sample backend endpoints: /users, /orders, /echo, /slow

Architecture note:
- Gateway never queries MongoDB in the request path.
- It caches a route snapshot from the control plane and refreshes periodically.
- In Phase 5, Redis will be added for distributed rate limiting and snapshot distribution.

Run order:
```bash
cd backend
npm run dev:control-plane
npm run dev:sample-backend
npm run dev:gateway
```

Example flow:
1. Register/login on control plane.
2. Create tenant and API key.
3. Create service with baseUrl http://localhost:4002.
4. Create route pathPrefix /api/users, methods ALL, stripPrefix true.
   Wait: stripPrefix removes /api/users, so upstream receives /.
   For sample backend /users, use pathPrefix /api and stripPrefix true,
   then GET http://localhost:4000/api/users -> upstream /users.
5. Call gateway with header x-api-key: <plain key>.
