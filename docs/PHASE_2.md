# Phase 2 - Identity, Tenancy & API Keys

Implemented:
- User registration and login with bcrypt password hashing
- JWT authentication for control-plane APIs
- Tenant creation and memberships
- RBAC roles: owner, admin, member, viewer
- Tenant isolation checks on tenant-scoped APIs
- API key generation with prefix + SHA-256 hashed storage
- API key list, revoke and rotate
- Subscription plans seed: Free, Basic, Premium, Enterprise
- Swagger UI at /api/docs and OpenAPI JSON at /api/openapi.json

Security notes:
- Plain API key is shown only once at creation/rotation.
- API key hash is never returned by list/create responses.
- Password hash is never returned.
- Owner membership cannot be changed or removed through member APIs.

Run:
```bash
cd backend
npm run dev:control-plane
```

Seed plans manually if needed:
```bash
cd backend
npm run seed:plans
```
