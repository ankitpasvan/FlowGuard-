# FlowGuard

**Intelligent API Traffic Management and Protection Platform**

FlowGuard ek API gateway hai jo backend services ko traffic spikes,
abuse aur failures se bachata hai — distributed rate limiting, IP
protection, circuit breaker, adaptive limiting aur Kafka-based
analytics ke saath. Pure JavaScript, MERN-style stack.

## Architecture

```
API Client -> Nginx -> Gateway replicas (data plane)
                          |  API key auth -> IP block check
                          |  Redis Lua rate limiting
                          |  circuit breaker -> proxy
                          |  async Kafka traffic event
Control plane (Express + MongoDB) -> route/policy snapshot -> Gateway
Kafka -> Analytics worker -> MongoDB hourly aggregates
React dashboard -> control-plane APIs only
Prometheus /metrics on gateway + control plane
```

Design rules:
- Gateway request path me MongoDB kabhi nahi — snapshot cache use hota hai.
- Kafka analytics async hai, request kabhi block nahi hoti.
- API keys hashed store hoti hain, plain key sirf ek baar dikhti hai.
- Rate limiting Redis Lua se atomic hai — kitne bhi gateway replicas hon,
  limit exact rehti hai (3 instances, limit 100, 150 requests: 100 allowed, 50 rejected — tested).

## Features

- JWT auth, multi-tenancy, RBAC (owner/admin/member/viewer)
- API key create/revoke/rotate, plan-based quotas
- Service + route registry, streaming proxy, strip prefix
- 4 rate-limit algorithms: Token Bucket, Fixed Window, Sliding Window
  Counter, Leaky Bucket (GCRA) — policy precedence API key > route > tenant > plan
- Distributed enforcement with Redis Lua, 429 + Retry-After, monthly quota,
  configurable fail-open/fail-closed
- Manual + automatic IP blocking, trusted-proxy-aware client IP, audit logs
- Kafka traffic analytics: dedupe, hourly aggregates, DLQ, analytics APIs
- Own circuit breaker (CLOSED/OPEN/HALF_OPEN) + adaptive limiting
  (NORMAL/HIGH/CRITICAL with hysteresis)
- Prometheus metrics (bounded labels) + Grafana dashboard JSON
- React dashboard on real APIs: overview, analytics, keys, policies,
  IP blocks, services, tenant settings
- Swagger/OpenAPI docs, Jest test suite

## Tech stack

React + Vite + Tailwind CSS · Node.js + Express (pure JavaScript) ·
MongoDB + Mongoose · Redis + Lua · Kafka + KafkaJS · JWT ·
Prometheus (prom-client) · Docker + Nginx · Jest + Supertest · k6

## Run locally (dev)

Prerequisites: Node 20+, MongoDB, Redis, Kafka running locally.

```bash
cd backend && npm install
cp .env.example .env   # JWT_SECRET aur INTERNAL_API_TOKEN set karo
npm run seed:plans
npm run dev:control-plane   # :4001
npm run dev:sample-backend  # :4002
npm run dev:gateway         # :4000
npm run dev:worker          # Kafka analytics worker
cd ../frontend && npm install && npm run dev   # :5173
```

Dashboard: http://localhost:5173 · Swagger: http://localhost:4001/api/docs
Gateway: http://localhost:4000 · Metrics: /metrics on :4000 and :4001

## Run with Docker (production-style)

```bash
JWT_SECRET=<random> INTERNAL_API_TOKEN=<random> \
  docker compose -f infra/docker-compose.prod.yml up -d --build
# gateway scale karna ho to:
docker compose -f infra/docker-compose.prod.yml up -d --scale gateway=3
```

## Tests

```bash
cd backend && npm test
```

## Load test

```bash
FLOWGUARD_API_KEY=fg_live_... k6 run infra/k6/gateway-load.js
```

## Project phases

Built in 10 approval-gated phases: foundation, identity/tenancy,
gateway core, rate-limit engine, distributed limiting, IP protection,
Kafka analytics, adaptive + circuit breaker, dashboard/observability,
production hardening. Har phase ke docs `docs/PHASE_*.md` me hain,
poori Hinglish guide `docs/HACKATHON_PROJECT_GUIDE.md` me hai.

## Measured load result (22 Dec 2026, developer laptop)

Single gateway instance + sample backend, same laptop, Node load script
(k6 script bhi repo me hai): 1000 requests, concurrency 50,
**759 req/sec, p50 51ms, p95 119ms, p99 358ms, sab 200**.
Ye laptop numbers hain, production capacity claim nahi.
