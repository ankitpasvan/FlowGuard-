# FlowGuard — Hackathon Project Guide

> Ye Ankit ki personal hackathon preparation guide hai. Har phase ke baad ye document aur iski PDF update hoti hai. Jo feature implemented nahi hai, use yahan Planned likha gaya hai — kuch bhi badha-chadha kar nahi likha gaya.
>
> Last updated: 21 December 2026 | Current status: Phase 10 of 10 complete | Tests: 63/63 passing

---

# 1. Project Introduction

## Project name
FlowGuard — Intelligent API Traffic Management and Protection Platform

## Overview (simple Hinglish)
Socho tumne ek API banayi aur duniya bhar ke developers use use kar rahe hain. Ab problems aati hain: koi ek user hazaron requests bhej kar server gira deta hai, kisi ki API key chori ho jati hai, tumhe pata nahi chalta kaun kitna use kar raha hai, aur har nayi service ke liye alag routing/auth code likhna padta hai.

FlowGuard in sab problems ka ek central solution hai. Ye tumhare backend services ke saamne ek **smart gate (gateway)** ki tarah khada hota hai. Har request pehle FlowGuard se guzregi: API key check hogi, sahi service tak route hogi, rate limit lagegi, aur traffic ka record bhi banta rahega.

Ek line me: **FlowGuard ek API Gateway + Rate Limiting + Traffic Protection platform hai, jo pure JavaScript (MERN stack) me ban raha hai.**

## Problem statement
- APIs ko abuse aur overload se bachana mushkil hota hai.
- Har service me alag se authentication, rate limiting aur routing likhna repetitive aur error-prone hai.
- Multi-tenant SaaS me har customer (tenant) ki alag limits, keys aur data isolation chahiye.
- Traffic visibility nahi hoti: kaun, kab, kitna, kaunsi API use kar raha hai.
- Ek server instance par limit lagana kaafi nahi; jab gateway scale hota hai to limit sab instances me milkar exact rehni chahiye.

## Proposed solution
FlowGuard do hisso me banta hai:
- **Control Plane** (port 4001): jahan admin/dashboard se users, tenants, API keys, services aur routes manage hote hain. Ye MongoDB se baat karta hai.
- **Data Plane / Gateway** (port 4000): jahan asal API traffic flow hota hai. Ye fast rehna chahiye, isliye request path me MongoDB query nahi hoti; route configuration cache (snapshot) se aati hai.

Iske upar rate-limiting algorithms (Phase 4 done), Redis-based distributed limiting (Phase 5 planned), IP protection (Phase 6), Kafka analytics (Phase 7), adaptive limiting + circuit breaker (Phase 8), dashboard (Phase 9) aur production hardening (Phase 10) planned hai.

## Target users
- Developers/teams jo apni APIs dusron ko dete hain (API providers).
- SaaS companies jinhe per-customer limits aur API keys chahiye.
- Students/developers jo system design seekhna chahte hain (ye project usi ke liye bhi hai).

## Real-world use cases
- Payment ya AI API par per-customer rate limit lagana (Free plan 60/min, Premium 1000/min).
- Ek tenant ki galat script se poori API ko girne se bachana.
- Nayi backend service ko bina gateway restart kiye route add karke live karna.
- Chori hui API key ko turant revoke/rotate karna.

## Main objectives
1. Secure API access: JWT dashboard users ke liye, API keys gateway clients ke liye.
2. Multi-tenancy with RBAC and strict tenant isolation.
3. Dynamic routing bina restart ke.
4. Chaaron classic rate-limit algorithms khud implement karke samajhna.
5. Distributed exact limiting Redis Lua se (planned).
6. Har cheez tests se verified, koi fake metric nahi.

---

# 2. Project Features

## Implemented (verified with tests)

### Phase 1 — Foundation
- Separate frontend (React + Vite + Tailwind) aur backend folders.
- Backend me 4 processes: gateway, control-plane, sample-backend, analytics-worker (skeleton).
- Health endpoints, environment validation (Zod), structured logging (Pino), request ID, central error handling.
- Docker Compose file MongoDB/Redis/Kafka ke liye (containers abhi laptop par up nahi hue — limitation section dekho).

### Phase 2 — Identity, Tenancy, API Keys
- Register / Login / Me APIs, bcrypt password hashing, JWT authentication.
- Tenant creation, memberships, RBAC roles: owner, admin, member, viewer.
- Tenant isolation: dusre tenant ka data access 403.
- API keys: `fg_live_` format, plain key sirf ek baar, database me sirf SHA-256 hash, list/revoke/rotate.
- Subscription plans seed: Free, Basic, Premium, Enterprise.
- Swagger UI documentation.

### Phase 3 — Gateway Core and Routing
- Service registry aur route registry per tenant (CRUD, RBAC protected).
- Gateway proxy: `x-api-key` compulsory, longest-prefix + method route matching, prefix strip, streaming body.
- Error codes: 401 invalid key, 404 no route, 502 upstream down, 504 upstream timeout.
- API key upstream ko forward nahi hoti.
- Route snapshot cache, har 15 second refresh, gateway MongoDB touch nahi karta.
- Sample backend endpoints: /users, /orders, /echo, /slow.

### Phase 4 — Rate Limiting Engine
- Chaaron algorithms pure JavaScript me, bina kisi library ke: Token Bucket, Fixed Window, Sliding Window Counter, Leaky Bucket (GCRA).
- Policy Engine: precedence API key > route > tenant > plan.
- Plan se default policy, X-RateLimit aur Retry-After headers helper.
- Benchmark script with actual measured numbers.

### Phase 5 — Distributed Rate Limiting (Redis Lua)
- Chaaron algorithms ke Redis Lua scripts, atomic execution.
- Policy CRUD APIs: tenant / route / API key scope.
- Gateway enforcement: limit cross = 429 + X-RateLimit headers + Retry-After.
- Monthly quota per API key plan ke hisaab se.
- Proof: 3 gateway instances, limit 100, exactly 100 allowed, 50 rejected.
- Redis down ho to fail-open (default) ya fail-closed, env configurable.

### Phase 6 — IP Protection and Abuse Detection
- Manual IP blocks per tenant: create/list/revoke, temporary ya permanent.
- Audit logs har block/unblock/auto-block par.
- Trusted-proxy-aware client IP (X-Forwarded-For spoofing protection).
- Abuse auto-block: invalid key attempts -> global block, rate violations -> tenant block, Redis TTL se auto-unblock.
- Blocked IP ko 403 IP_BLOCKED.

### Phase 7 — Kafka Traffic Analytics
- Gateway har request ka event Kafka topic par bhejta hai, fire-and-forget.
- Analytics worker hourly aggregates banata hai, duplicate events skip.
- Kharab events DLQ topic me.
- Analytics summary/timeseries APIs.
- Native Kafka 4.4.0 KRaft laptop par, scheduled task auto-start.

### Phase 8 — Adaptive Limiting and Circuit Breaker
- Circuit breaker khud implement: CLOSED/OPEN/HALF_OPEN per service.
- Adaptive limiting NORMAL/HIGH/CRITICAL, multiplier 1/0.5/0.25, hysteresis + cooldown.
- Graceful shutdown gateway me.

### Phase 9 — Observability and Dashboard
- Prometheus /metrics gateway + control plane, bounded labels, Grafana dashboard JSON.
- React dashboard real APIs par: Overview, Analytics, Keys, Policies, IP Blocks, Services, Settings.

### Phase 10 — Production Hardening and Proof
- Dockerfiles (non-root, multi-stage), full prod compose, Nginx gateway scale-out.
- Auth rate limiting, k6 script, measured load: 759 rps laptop par, p95 119ms.
- Final README architecture/features/run instructions ke saath.

## Partially implemented
- Docker Compose file ready hai lekin laptop par Docker engine unstable hai; dev Redis native Windows port se chal raha hai (scheduled task FlowGuardRedis, port 6379).

## Planned

---

# 3. Technology Stack

| Technology | Kahan use hoti hai | Kyun |
|---|---|---|
| React.js + Vite + Tailwind CSS | Frontend dashboard (skeleton abhi) | Fast dev, component-based UI, utility styling |
| Node.js + Express.js | Gateway, control plane, sample backend | Pure JavaScript stack, ek hi language har jagah |
| MongoDB + Mongoose | Users, tenants, keys, services, routes, plans | Flexible schema, MERN ka natural fit |
| JWT (jsonwebtoken) | Dashboard/control-plane authentication | Stateless auth, server par session store nahi |
| bcryptjs | Password hashing | Password kabhi plain store nahi hota |
| Zod | Environment aur request validation | Galat input early reject, type-safe feeling JS me |
| Pino | Structured JSON logging | Production-grade logs, request ID ke saath trace |
| Helmet + CORS | HTTP security headers, frontend origin control | Basic web security by default |
| Swagger UI | API documentation /api/docs | Judge ko live APIs dikhane ke liye best |
| Jest + Supertest | Backend tests (38 tests) | API integration tests bina server manually chalaye |
| Redis + Lua (ioredis) | Distributed rate limiting | Atomic scripts, exact limit across instances |
| Kafka 4.4 + KafkaJS | Traffic analytics pipeline | Async events, request path block nahi hota |
| Prometheus + Grafana | /metrics live, dashboard JSON ready | Metrics aur dashboards |
| Docker Compose | Mongo/Redis/Kafka local infra | Ek command me poora infra |
| Git + GitHub | Version control | Phase-wise commits, portfolio proof |

Important decision: **Pure JavaScript, no TypeScript.** Ye Ankit ka explicit decision tha taaki code padhna aur explain karna asaan rahe.

---

# 4. Project Architecture

## Architecture overview

```
API Client
    |
    |  x-api-key header ke saath request
    v
Gateway (Data Plane, port 4000)
    |-- API key verify (control plane se, cache ke saath)
    |-- Route match (snapshot cache se, MongoDB nahi)
    |-- Rate limit (Phase 5 me Redis se)
    v
Backend Service (jaise Sample Backend, port 4002)

Control Plane (port 4001)
    |-- Register/Login (JWT)
    |-- Tenants, Members, RBAC
    |-- API Keys
    |-- Services aur Routes registry
    |-- Plans
    v
MongoDB (port 27017 local)
```

## Sabse important architecture rule
**Gateway request path me MongoDB query kabhi nahi karega.** Kyun? Gateway har request par chalta hai; agar har request par database query hogi to latency badhegi aur database bottleneck ban jayega. Isliye control plane route configuration ka snapshot deta hai, gateway use memory me cache karta hai aur har 15 second me refresh karta hai.

## Folder structure

```
FlowGuard/
  frontend/                  React + Vite + Tailwind dashboard (skeleton)
    src/pages/HomePage.jsx   Health status page
    src/services/            API call helpers
  backend/
    src/
      gateway/               Data plane: proxy, snapshot, key verifier
      control-plane/         Management APIs
      sample-backend/        Demo upstream service
      analytics-worker/      Kafka worker skeleton (Phase 7)
      modules/               auth, tenants, apiKeys, plans, registry, internal
      rate-limit-core/       Chaaron algorithms + policy engine
      common/                Logger, errors, middleware, health
      config/                env validation, database connection
      docs/openapi.js        Swagger specification
    tests/                   health, phase2, phase3, phase4 tests
  infra/docker-compose.yml   MongoDB, Redis, Kafka
  docs/                      Phase docs + ye guide
```

## Frontend-backend communication
Frontend abhi sirf control-plane ke /health endpoint ko call karke status dikhata hai. Phase 9 dashboard bhi sirf control-plane APIs use karega, gateway ko nahi — kyunki dashboard management ke liye hai, traffic ke liye nahi.

## Database architecture
MongoDB collections: users, tenants, memberships, apikeys, plans, services, routes. Har tenant-scoped collection me `tenant` field hai taaki isolation enforce ho sake. Detail schema section 7 me hai.

---

# 5. Feature-Wise Technical Implementation

## Feature 1: Authentication (Register/Login)
- Purpose: Dashboard users ki pehchan.
- User workflow: Register -> JWT token milta hai -> har control-plane request me `Authorization: Bearer <token>`.
- Technical: Password bcrypt se hash (12 rounds), JWT sign hota hai user id + email ke saath, expiry 7 din.
- Files: modules/auth/user.model.js, auth.service.js, auth.controller.js, auth.routes.js, auth.validation.js; common/middleware/authenticate.js; common/utils/jwt.js.
- APIs: POST /api/v1/auth/register, POST /api/v1/auth/login, GET /api/v1/auth/me.
- Database: users collection, email unique, passwordHash select:false (query me default nahi aata).
- Testing: Phase 2 tests — duplicate email 409, wrong password 401, passwordHash response me kabhi nahi.

## Feature 2: Tenancy and RBAC
- Purpose: Har customer/company ka alag workspace, aur uske andar roles.
- User workflow: User tenant banata hai, wo owner banta hai, dusre users ko email se admin/member/viewer bana kar add karta hai.
- Technical: Membership collection tenant+user+role store karti hai, compound unique index. requireTenantRole middleware har tenant API se pehle membership aur role check karta hai.
- Files: modules/tenants/*, common/middleware/requireTenantRole.js.
- APIs: POST/GET /api/v1/tenants, GET /api/v1/tenants/:tenantId, members CRUD.
- Rules: Owner ko remove/change nahi kiya ja sakta. Viewer API keys nahi dekh/bana sakta. Outsider ko 403.
- Testing: Phase 2 tests me viewer restriction, outsider isolation, owner protection verified.

## Feature 3: API Keys
- Purpose: Gateway clients ki pehchan. JWT insaanon ke liye hai, API key machines/apps ke liye.
- Format: `fg_live_<prefix>_<secret>`. Prefix public identifier hai, secret private hai.
- Technical: Database me sirf SHA-256 hash store hota hai. Plain key sirf creation/rotation par ek baar dikhti hai. Verify karte time prefix se record dhundhte hain, phir timing-safe comparison se hash match karte hain.
- Files: modules/apiKeys/*.
- APIs: POST/GET/DELETE /api/v1/tenants/:tenantId/api-keys, POST .../:keyId/rotate.
- Testing: Plain key list me kabhi nahi, revoked key verify fail, rotate par purani key band.

## Feature 4: Plans
- Purpose: Subscription tiers jinse default rate limits aayengi.
- Data: Free 60/min, Basic 300/min, Premium 1000/min, Enterprise 5000/min, monthly quota ke saath.
- Technical: seedPlans() upsert karta hai, control plane start par auto-seed.
- API: GET /api/v1/plans.

## Feature 5: Service and Route Registry
- Purpose: Admin batata hai kaunsi backend service kahan hai aur kaunsa path prefix us tak jayega.
- Example: Service "Sample Backend" baseUrl http://localhost:4002, Route pathPrefix /api stripPrefix true. To GET /api/users gateway se backend ke /users par jayega.
- Files: modules/registry/service.model.js, route.model.js, registry.service.js, registry.controller.js, registry.routes.js, registry.validation.js.
- APIs: /api/v1/tenants/:tenantId/services aur /routes par CRUD.
- RBAC: Owner/admin write, member read, viewer no access.

## Feature 6: Gateway Proxy
- Purpose: Asal traffic ko sahi backend tak safely pahunchana.
- Internal flow:
  1. Client x-api-key ke saath gateway ko call karta hai.
  2. Gateway key verify karta hai (control plane internal API, 60 second cache).
  3. Tenant ke routes me longest prefix + method match dhundhta hai.
  4. Request body stream karke upstream ko bhejta hai, JSON parse nahi karta.
  5. x-request-id, x-tenant-id, x-forwarded headers add hote hain; x-api-key hata di jati hai.
  6. Upstream response stream karke client ko wapas.
- Files: gateway/app.js, gateway/proxy.js, gateway/snapshotStore.js, gateway/apiKeyVerifier.js, modules/internal/internal.routes.js.
- Errors: 401 key problem, 404 route nahi, 502 backend down, 504 backend timeout.
- Testing: Phase 3 ke 9 tests + live 3-service verification.

## Feature 7: Rate Limiting Algorithms
- Purpose: Ek client ko dusron ka hissa khane se rokna.
- Chaaron algorithms ek hi decision shape dete hain: allowed, limit, remaining, retryAfterMs, resetAt.
- Files: rate-limit-core/tokenBucket.js, fixedWindow.js, slidingWindow.js, leakyBucket.js, policyEngine.js, benchmark.js.
- Testing: 14 deterministic tests fake clock ke saath. Benchmark laptop par 2 lakh calls per algorithm, lagbhag 95 lakh se 1 crore ops/second in-memory.
- Status: Algorithms Redis Lua ke saath gateway me enforced hain (Phase 5).

## Feature 8: Distributed Rate Limiting (Phase 5)
- Purpose: Multiple gateway instances milkar bhi exact limit rakhen.
- Problem: Har instance apna counter rakhe to 3 instances x 100 limit = 300 pass ho jayenge. Aur shared counter bina atomicity ke race condition dega.
- Solution: Counter Redis me ek jagah, check-and-increment Lua script me atomically.
- Files: rate-limit-core/redisScripts.js, redisLimiter.js, modules/policies/*, gateway/redisClient.js, gateway/app.js.
- APIs: /api/v1/tenants/:tenantId/policies par CRUD.
- Flow: Request -> API key verify (policy bhi aati hai) -> route match (snapshot me resolved policy) -> precedence se policy choose -> Redis Lua check -> allowed to proxy with headers, denied to 429.
- Testing: Har algorithm exact limit, monthly quota exact, 3 instances par 150 requests me exactly 100 allowed 50 rejected. Live verify: limit 3 par pehli 3 calls 200, 4th-5th 429 with Retry-After.

## Feature 9: IP Protection (Phase 6)
- Purpose: Bure IPs ko gateway par hi rokna, backend tak pahunchne se pehle.
- Manual blocks MongoDB me, snapshot se gateway tak. Auto-blocks Redis me TTL ke saath.
- Files: modules/ipBlocks/*, modules/audit/auditLog.model.js, gateway/clientIp.js, gateway/abuseTracker.js.
- APIs: /ip-blocks CRUD, /audit-logs.
- X-Forwarded-For blindly trust nahi: TRUST_PROXY_HOPS default 0, warna attacker fake IP bhej kar block se bachega.
- Testing: Manual block 403, revoke par access wapas, audit entries, rate abuse auto-block, invalid key abuse global block, spoofed header ignored. Live verify me IPv6 loopback ::1 vs 127.0.0.1 mismatch mila, normalize fix kiya.

## Feature 10: Kafka Analytics (Phase 7)
- Purpose: Traffic visibility bina request slow kiye.
- Flow: Gateway event publish (fire-and-forget) -> Kafka topic -> worker consumer -> dedupe -> hourly aggregate MongoDB -> analytics APIs.
- Files: gateway/analyticsProducer.js, analytics-worker/index.js, modules/analytics/*.
- Idempotency: Kafka at-least-once hai, ProcessedEvent unique eventId duplicate rokta hai.
- DLQ: kharab event pipeline nahi rokta, dead-letter topic me jata hai.
- Testing: Aggregate+dedupe exact, Kafka producer-consumer e2e, live 3 gateway calls ke baad summary totalRequests=3, avg latency 26.33ms.
- Kafka setup seekh: Windows par wmic missing tha, KAFKA_HEAP_OPTS set karke bypass kiya; localhost ki jagah 127.0.0.1 use kiya IPv6 confusion se bachne ke liye.

## Feature 11: Circuit Breaker + Adaptive Limiting (Phase 8)
- Circuit breaker MCB jaisa: backend fail ho to OPEN, turant 503, cooldown ke baad HALF_OPEN probe, success par CLOSED.
- Adaptive: EWMA latency + error rate se state, limit multiplier se kam, hysteresis flapping rokta hai.
- Files: gateway/circuitBreaker.js, gateway/adaptiveLimiter.js.
- Testing: State machine unit tests, adaptive transitions, dead backend par 502,502, phir fast 503 CIRCUIT_OPEN. Live adaptive header NORMAL verified.

## Feature 12: Dashboard + Metrics (Phase 9)
- Dashboard har data real API se leta hai, dummy kuch nahi.
- Metrics labels bounded: service/method/status class. Tenant label nahi, cardinality explosion se bachne ke liye.
- Files: frontend/src/App.jsx, pages/*, backend/src/common/metrics.js, infra/grafana-dashboard.json.
- Testing: /metrics tests, frontend build pass, live dashboard 200 + gateway + analytics verified.

## Feature 13: Production Hardening (Phase 10)
- Gateway replicas Nginx ke peeche, rate limiting Redis par isliye scale par bhi exact.
- Secrets env se, compose bina secret start nahi hota. Containers non-root.
- Load proof: 1000 requests, concurrency 50, 759 rps, p50 51ms, p95 119ms, sab 200 — laptop numbers, imaandari se label kiye.
- Load test me tenant-policy validation bug mila (scopeId null) aur fix hua — testing ka asli fayda.

---

# 6. Important Code Explanations

## Route matching (snapshotStore.js)
Gateway tenant ke routes filter karta hai, method check karta hai, phir sabse lamba pathPrefix jeet-ta hai. Kyun longest? Agar /api aur /api/users dono routes hain to /api/users wali request zyada specific route par jani chahiye.

## API key verification (apiKey.service.js)
Plain key kabhi database me nahi hoti. Verify flow: key se prefix nikalo, prefix se record dhundho, diye gaye key ka SHA-256 hash banao, timingSafeEqual se compare karo. Timing-safe isliye taaki attacker response time measure karke hash guess na kar sake.

## Token Bucket consume (tokenBucket.js)
Pehle elapsed time ke hisaab se tokens refill, capacity se zyada kabhi nahi. Tokens cost se zyada ya barabar hain to allowed aur tokens kam. Warna retryAfterMs calculate hota hai ki kitni der me 1 token milega.

## GCRA (leakyBucket.js)
Sirf ek number state hai: Theoretical Arrival Time. Emission interval = window/limit. Request tab allowed jab wo schedule se tolerance se zyada aage na ho. Koi queue nahi, koi timer nahi — isliye ye sabse elegant algorithm hai.

## Policy precedence (policyEngine.js)
resolvePolicy function API key, route, tenant, plan order me pehli mili policy return karta hai. Specific hamesha general ko override karta hai.

## Snapshot refresh (gateway/server.js)
Gateway start par snapshot load karta hai, phir har 15 second refresh. Refresh fail ho to purana snapshot use hota rehta hai — control plane down hone par bhi traffic chalta rehta hai. Ye ek important resilience decision hai.

---

# 7. Database and API Documentation

## Collections

### users
name, email (unique), passwordHash (hidden), timestamps.

### tenants
name, slug (unique), plan (free/basic/premium/enterprise), createdBy.

### memberships
tenant, user, role (owner/admin/member/viewer). Tenant+user compound unique.

### apikeys
tenant, createdBy, name, prefix (unique), keyHash (hidden), status (active/revoked), expiresAt, lastUsedAt, revokedAt.

### plans
name, slug (unique), priceMonthlyInr, requestsPerMinute, monthlyQuota.

### services
tenant, name, baseUrl, timeoutMs, status, createdBy. Tenant+name unique.

### routes
tenant, service, name, pathPrefix, methods, stripPrefix, status, createdBy.

## Relationships
Ek user kai tenants ka member ho sakta hai. Ek tenant ke kai members, API keys, services aur routes hote hain. Ek service ke kai routes ho sakte hain. Membership hi user aur tenant ko jodti hai aur role rakhti hai.

## Main APIs

| Method | Endpoint | Kaam | Auth |
|---|---|---|---|
| POST | /api/v1/auth/register | Register | Public |
| POST | /api/v1/auth/login | Login | Public |
| GET | /api/v1/auth/me | Current user | JWT |
| POST | /api/v1/tenants | Tenant create | JWT |
| GET | /api/v1/tenants | My tenants | JWT |
| POST | /api/v1/tenants/:id/members | Member add | JWT owner/admin |
| POST | /api/v1/tenants/:id/api-keys | API key create | JWT owner/admin |
| GET | /api/v1/tenants/:id/api-keys | Keys list | JWT owner/admin/member |
| DELETE | /api/v1/tenants/:id/api-keys/:keyId | Key revoke | JWT owner/admin |
| POST | /api/v1/tenants/:id/api-keys/:keyId/rotate | Key rotate | JWT owner/admin |
| POST | /api/v1/tenants/:id/services | Service register | JWT owner/admin |
| POST | /api/v1/tenants/:id/routes | Route create | JWT owner/admin |
| GET | /api/v1/plans | Plans list | JWT |
| GET | /internal/route-snapshot | Gateway snapshot | Internal token |
| POST | /internal/verify-api-key | Key verify | Internal token |
| ANY | Gateway port 4000 /* | Proxied traffic | x-api-key |
| GET | /gateway/status | Gateway route count | Public local |

## Example: API key create response
Plain key sirf is response me ek baar aati hai, warning ke saath ki abhi save kar lo.

## Example: Gateway call
Client header bhejta hai: x-api-key: fg_live_... aur GET http://localhost:4000/api/users call karta hai. Response sample backend ke users hote hain, saath me x-flowguard-route header batata hai kaunsa route match hua.

## Authentication flow
Dashboard user: email+password -> bcrypt compare -> JWT -> Bearer token.
Gateway client: API key -> prefix lookup -> SHA-256 hash compare -> tenant identify -> route match -> proxy.

---

# 8. Development Changelog

## 19 December 2026 — Phase 1 Foundation
- Project Desktop par banaya: C:\Users\ASUS\Desktop\FlowGuard, VS Code.
- Stack final: Pure JavaScript, React + Node/Express + MongoDB. TypeScript explicitly removed.
- Frontend/backend separation, 4 backend processes, health endpoints, env validation, logging, error handling.
- Docker Compose file ready; containers laptop Docker issue ki wajah se up nahi hue.
- Tests 4/4, frontend build pass.

## 20 December 2026 — Phase 2 Identity and Tenancy
- Auth, tenants, memberships, RBAC, API keys, plans, Swagger.
- Local MongoDB (port 27017) use kiya kyunki Docker down tha.
- backend/.env me random JWT secret, Git me nahi jata.
- Tests 14/14, live register-to-API-key flow verified.
- Purana khali Java Projects folder delete kiya.

## 20 December 2026 — Phase 3 Gateway Routing
- Service/route registry, internal snapshot aur verify endpoints.
- Streaming gateway proxy, snapshot cache, API key cache.
- Sample backend endpoints.
- Tests 24/24, live 3-service proxy verified.

## 20 December 2026 — Phase 4 Rate Limiting Engine
- Chaaron algorithms khud implement kiye, policy engine, headers helper.
- Benchmark script; laptop par lagbhag 95 lakh–1 crore ops/sec per algorithm in-memory.
- Tests 38/38, lint pass.

## 21 December 2026 — Phase 5 Distributed Rate Limiting
- Docker engine phir band ho gaya, isliye Redis ka native Windows port (5.0.14.1) C:\Users\ASUS\Tools\Redis me chalaya, scheduled task FlowGuardRedis se login par auto-start.
- ioredis dependency add ki.
- Chaaron Lua scripts, RedisRateLimiter, policy CRUD, gateway 429 enforcement, monthly quota, fail-open/fail-closed.
- Live verify me pehli request par Redis connect race mila (fail-open ho gayi), ensureConnected fix kiya, phir limit 3 par exact 3 allowed 2 rejected verified.
- Tests 43/43, lint pass.

## 21 December 2026 — Phase 6 IP Protection
- Manual IP blocks, audit logs, trusted proxy IP detection, abuse auto-blocks.
- Tests 48/48, lint pass, live manual block 403 verified.

## 22 December 2026 — Phase 7 Kafka Analytics
- Native Kafka 4.4.0 KRaft install, wmic workaround, scheduled task FlowGuardKafka.
- Producer, worker, dedupe, aggregates, DLQ, analytics APIs.
- Tests 52/52, live e2e summary verified.

## 22 December 2026 — Phase 8 Adaptive + Circuit Breaker
- Tests 60/60, live adaptive header + analytics verified.

## 22 December 2026 — Phase 9 Dashboard + Observability
- Tests 62/62, frontend build pass, live dashboard verified.

## 24 December 2026 — Dashboard UI Redesign
- Unique Sentinel theme: deep green sidebar, lime live indicator, icon navigation, overview traffic-shield hero, accent stat cards, dark auth screen.
- Frontend lint clean (0 errors), production build pass.

## 22 December 2026 — Phase 10 Production Hardening (Final)
- Tests 63/63, compose config valid, load test measured.
- Project ke 10 phases complete.

## 20 December 2026 — Hackathon Mode
- Ye master guide aur PDF banayi gayi.
- Rule: har significant change ke baad guide + PDF update hogi, teaching Hinglish me hogi.

---

# 9. Current Project Status

## Completed
Phase 1 Foundation, Phase 2 Identity/Tenancy/API Keys, Phase 3 Gateway Routing, Phase 4 Rate Limit Algorithms, Phase 5 Redis Distributed Limiting, Phase 6 IP Protection, Phase 7 Kafka Analytics, Phase 8 Adaptive/Circuit Breaker, Phase 9 Dashboard, Phase 10 Hardening. Kul tests 63/63 passing, lint passing.

## In progress
Kuch nahi. Saare 10 phases complete hain.

## Pending
Commit/push aur deployment decision baki hai.

## Known limitations (honest list)
- Docker containers laptop par verified up nahi hue; engine start hokar band ho jata hai. Dev Redis native Windows port (purana version 5.0) se chal raha hai; production ke liye Docker/Redis 7 chahiye.
- API key verification abhi control plane HTTP call + cache se hoti hai.
- Frontend sirf health skeleton hai, dashboard nahi bana.
- Analytics worker skeleton hai, Kafka pipeline nahi bani.
- Phase 3-10 code abhi commit nahi hua (approval pending).
- Backend dev dependencies me 19 moderate audit vulnerabilities (Jest chain) — hardening phase me review hoga.

## Next steps
1. Phase 3-10 commit + push.
2. Deployment (no-card host) decision.
3. Docker theek ho to Redis container par shift karna.

---

# 10. Hackathon Interview Preparation

## 30-second explanation
FlowGuard ek API traffic management platform hai. Ye backend services ke saamne ek smart gateway ki tarah khada hota hai: API key verify karta hai, request ko sahi service tak route karta hai, aur rate limiting se APIs ko abuse aur overload se bachata hai. Isme multi-tenancy, RBAC, dynamic routing aur chaaron classic rate-limit algorithms khud implement kiye gaye hain, pure JavaScript MERN stack me, 63 tests ke saath verified.

## 2-minute explanation
Problem ye hai ki jab aap API public karte ho to koi bhi ek client hazaron requests bhej kar server gira sakta hai, aur har service me auth, routing aur limits alag se likhna padta hai. FlowGuard isko do hisso me solve karta hai. Control plane par admin users, tenants, API keys, services aur routes manage karta hai, MongoDB ke saath. Data plane gateway asal traffic handle karta hai: API key check, route match, streaming proxy — bina MongoDB query ke, kyunki route snapshot cache hota hai. Rate limiting ke chaaron algorithms — Token Bucket, Fixed Window, Sliding Window aur GCRA — maine khud implement kiye hain policy engine ke saath, jahan API key policy route, tenant aur plan ko override karti hai. Redis Lua se distributed exact limiting implemented hai: 3 gateway instances milkar bhi exact 100 limit rakhte hain, proof test ke saath.

## Detailed technical explanation
Architecture control plane/data plane separation par hai. Control plane Express + Mongoose hai, JWT auth, bcrypt hashing, tenant-scoped RBAC middleware, hashed API keys. Gateway alag Express process hai jo body parse nahi karta, stream proxy karta hai, snapshot cache aur API key verification cache rakhta hai. Internal endpoints internal token se protected hain. Rate-limit core pure functions/classes hain common decision shape ke saath, deterministic tests fake clock se chalte hain. Har phase tests se verified hai, koi fake metric nahi.

## Technology selection reasons
- JavaScript har jagah: ek language, seekhna aur explain karna asaan.
- Express: halka, middleware model gateway ke liye perfect.
- MongoDB: tenant-scoped documents, flexible policy schema aage kaam aayega.
- Redis planned: atomic Lua scripts distributed counters ke liye industry standard.
- Kafka planned: analytics async, request path kabhi block nahi.

## Challenges and solutions
- Docker laptop par unstable: local MongoDB service use karke Phase 2–4 aage badhaya, Docker ko Phase 5 se pehle fix karna hai.
- Gateway ko fast rakhna: MongoDB request path se bahar, snapshot cache, streaming proxy, key verification cache.
- API key security: plain key kabhi store nahi, sirf hash, ek baar display, timing-safe compare.
- Fixed window boundary burst: sliding window counter se smooth kiya, test me dono behaviour prove kiye.

## Future scope
Redis distributed limiting, IP protection, Kafka analytics, adaptive limiting, circuit breaker, dashboard, Prometheus/Grafana, Nginx scale-out, k6 load proof, cloud deployment.

## Frequently asked questions

### Q1. API Gateway kya hota hai?
Backend services ke saamne khada ek entry point jo auth, routing, rate limiting jaise cross-cutting kaam ek jagah karta hai, taaki har service ko ye dobara na likhna pade.

### Q2. JWT aur API key me farak?
JWT insaan/dashboard session ke liye hai, expiry ke saath. API key machine/app identity ke liye hai, revoke/rotate ho sakti hai, plan limits usi par lagti hain.

### Q3. API key database me plain kyun nahi rakhte?
Database leak ho jaye to saari keys chori ho jayengi. Hash rakhne se leak ke baad bhi key usable nahi hoti. Plain key sirf ek baar dikhti hai.

### Q4. Token Bucket aur Leaky Bucket me farak?
Token bucket burst allow karta hai capacity tak. Leaky bucket/GCRA traffic ko smooth karta hai fixed rate par. Dono ka long-term rate same ho sakta hai, behaviour alag hai.

### Q5. Fixed Window ki kamzori?
Boundary burst: window ke end aur next ke start par milkar 2x limit pass ho sakta hai.

### Q6. Sliding Window exact hai kya?
Counter version approximate hai: previous window ka weighted estimate. Exact version har timestamp store karta hai, memory zyada. Humne O(1) memory wala counter version chuna.

### Q7. Gateway MongoDB kyun nahi query karta?
Har request par DB query latency aur bottleneck hai. Snapshot cache se route matching memory me hota hai.

### Q8. Multi-tenancy isolation kaise enforce hoti hai?
Har tenant-scoped query me tenant id filter hai, aur middleware pehle membership check karta hai. Dusre tenant ka resource maango to 403, existence leak nahi hoti.

### Q9. RBAC kaise kaam karta hai?
Membership me role hai. requireTenantRole middleware allowed roles list ke against check karta hai. Owner/admin write, member read, viewer sabse kam.

### Q10. Route matching kaise hoti hai?
Tenant filter, method filter, prefix match, phir longest prefix wins. Specific route general ko hara deta hai.

## Difficult follow-up questions judges may ask

### Q1. Teen gateway instances hain, limit 100/min hai. Exact 100 kaise guarantee karoge?
Counter Redis me ek jagah hai aur check-and-increment Lua script me atomically hota hai, isliye race condition nahi hoti. Proof test bhi hai: 3 gateway instances, limit 100, 150 requests me exactly 100 allowed aur 50 rejected.

### Q2. Redis down ho jaye to kya hoga?
Implemented hai: default fail-open hai taaki traffic na ruke, header X-RateLimit-Mode: fail-open aata hai. Env RATE_LIMIT_FAIL_MODE=closed karne par 503 milega. Trade-off availability vs protection ka hai; adaptive emergency limiter Phase 8 me aayega.

### Q3. Control plane down ho to gateway?
Snapshot cache ki wajah se traffic chalta rehta hai purane routes par. Naye routes/keys tab tak nahi aayenge jab tak control plane wapas na aaye. API key cache bhi madad karta hai.

### Q4. Ek tenant dusre ka data kaise nahi dekh sakta?
Har query tenant-scoped hai, membership middleware pehle check karta hai, tests me outsider access 403 verified hai.

### Q5. Rate limit algorithm kaunsa choose karoge production me?
Default Token Bucket, kyunki real clients burst karte hain aur average rate control rehta hai. Strict smoothing chahiye to GCRA. Policy engine se per-route choice possible hai.

### Q6. Scale kaise karega?
Gateway stateless hai snapshot cache ke saath, horizontal scale ho sakta hai. Shared state Redis me jayega. Analytics Kafka se async hoga taaki request path halka rahe.

### Q7. Security me sabse important cheezein?
Hashed API keys, bcrypt passwords, JWT expiry, RBAC, tenant isolation, internal token, API key upstream leak nahi, helmet headers, validation har input par.

### Q8. Tumne khud kya implement kiya, library kya hai?
Chaaron rate-limit algorithms, policy engine, gateway proxy, snapshot store, RBAC middleware — ye sab khud likha hai. Express, Mongoose, JWT, bcrypt jaise standard libraries use ki hain, jaise production me hota hai.

---

# 11. My Learning Notes

## Concepts jo ab samajhne chahiye
- Control plane vs data plane: management alag, traffic alag.
- Middleware: request ke raaste me check-points, jaise authenticate phir requireTenantRole.
- Hashing vs encryption: hash one-way hai, password/key verify hota hai, wapas nahi milta.
- JWT: signed token, server ko session store nahi karna padta.
- RBAC: role ke hisaab se permission.
- Tenant isolation: har query me tenant filter.
- Streaming proxy: body ko memory me load kiye bina aage bhejna.
- Snapshot cache: configuration ki copy memory me, periodic refresh.
- Token bucket, fixed window, sliding window, GCRA: chaaron ke trade-offs.
- Policy precedence: specific overrides general.
- Atomicity: distributed counter me race condition aur Lua script ka role (Phase 5).
- Deterministic tests: fake clock dekar time-dependent logic test karna.

## Difficult concepts simple words me
- GCRA: Ek schedule samjho. Har request ka ideal time hota hai. Thoda aage chal sakte ho (burst), zyada aage nahi.
- Sliding window estimate: Pichhle minute ka hissa isliye jodte hain kyunki wo requests abhi bhi pichhle 60 seconds ke andar hain.
- Timing-safe compare: Password/hash compare me time leak na ho isliye poora compare hamesha hota hai.

## Interview se pehle revise karna hai
1. Chaaron algorithms ek-ek example ke saath.
2. Gateway request flow step by step.
3. API key security flow.
4. Control plane/data plane kyun alag.
5. Redis Lua atomicity aur 3-instance exact-limit proof.
6. Honest limitations: Docker pending, dashboard pending, native Redis purana version.

## Demo script (judge ke saamne)
1. Control plane, sample backend, gateway start karo.
2. Swagger kholo, register + tenant + API key banao.
3. Service aur route register karo.
4. Gateway par bina key call: 401 dikhao.
5. Key ke saath /api/users: users aaye, route header dikhao.
6. Route policy limit 3 lagao, 5 calls karo: 3 baar 200, phir 429 with Retry-After dikhao.
7. Tests chalao: 63/63 pass dikhao, 3-instance exact 100 wala test highlight karo.

---

# 12. How to Run

Teen terminal chahiye:

```
cd backend
npm run dev:control-plane
npm run dev:sample-backend
npm run dev:gateway
```

Frontend ke liye alag terminal:

```
cd frontend
npm run dev
```

Tests aur benchmark:

```
cd backend
npm test
npm run benchmark:rate-limit
```

URLs: Gateway http://localhost:4000, Control Plane http://localhost:4001, Swagger http://localhost:4001/api/docs, Sample Backend http://localhost:4002, Frontend http://localhost:5173.

---

*Ye guide har phase ke baad update hoti hai. Agla update Phase 5 ke baad hoga.*
