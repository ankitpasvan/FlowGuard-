# Phase 10 - Production Hardening and Proof

## Docker
- backend/Dockerfile: multi-stage, non-root user, healthcheck, prod deps only.
- frontend/Dockerfile: Vite build + Nginx serve.
- infra/docker-compose.prod.yml: poora stack (mongo, redis, kafka,
  control-plane, gateway, worker, sample-backend, nginx, frontend).
- Gateway scale: docker compose -f infra/docker-compose.prod.yml up -d --scale gateway=3
  Nginx least_conn se gateway replicas par load balance karta hai.
  Rate limiting Redis par hai isliye replicas milkar exact limit dete hain.
- Secrets env se aate hain, compose bina JWT_SECRET/INTERNAL_API_TOKEN start nahi hoga.

## Security
- Auth endpoints par rate limit (brute force protection).
- Helmet headers, CORS restricted origin, API keys hashed, JWT dashboard,
  internal token gateway-control-plane ke beech, non-root containers,
  .dockerignore me .env excluded.

## Load test
k6 script: infra/k6/gateway-load.js
FLOWGUARD_API_KEY=... k6 run infra/k6/gateway-load.js
Actual measured numbers guide/README me hain, machine aur setup ke saath.

## Measured load result (22 Dec 2026, developer laptop)

Single gateway instance + sample backend, same laptop, Node load script
(k6 script bhi repo me hai): 1000 requests, concurrency 50,
**759 req/sec, p50 51ms, p95 119ms, p99 358ms, sab 200**.
Ye laptop numbers hain, production capacity claim nahi.
