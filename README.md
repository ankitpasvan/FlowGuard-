# FlowGuard

Intelligent API Traffic Management and Protection Platform.

Pure JavaScript (ES6+) project. No TypeScript.

## Current Status

Phase 1 - Foundation & Infrastructure Skeleton

Implemented in Phase 1:
- Separate frontend and backend folders
- Backend services: gateway, control-plane, analytics-worker, sample-backend
- Health endpoints for HTTP services
- Environment validation, structured logging, central error handling
- Docker Compose infrastructure definition for MongoDB, Redis and Kafka
- Backend health tests
- React + Vite frontend skeleton

Not implemented yet:
- Authentication and API keys (Phase 2)
- Gateway routing/proxy (Phase 3)
- Rate limiting algorithms (Phase 4)
- Redis Lua distributed limiting (Phase 5)

## Project Structure

```text
FlowGuard/
  frontend/   React.js dashboard skeleton
  backend/    Node.js + Express.js services
  infra/      Docker Compose infrastructure
  docs/       Project documentation
```

## Run Backend Services

Open separate terminals:

```bash
cd backend
npm install
npm run dev:gateway
npm run dev:control-plane
npm run dev:sample-backend
npm run dev:worker
```

Health endpoints:
- Gateway: http://localhost:4000/health
- Control Plane: http://localhost:4001/health
- Sample Backend: http://localhost:4002/health

## Run Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend: http://localhost:5173

## Tests

```bash
cd backend
npm test
```

## Infrastructure

```bash
docker compose -f infra/docker-compose.yml up -d
```

MongoDB is mapped to host port 27018 to avoid conflict with a local MongoDB service on 27017.
Redis uses 6379. Kafka uses 9092.
