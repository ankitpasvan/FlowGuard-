# Phase 1 - Foundation & Infrastructure Skeleton

Goal: create a runnable, testable skeleton without implementing Phase 2 features.

Backend processes:
- gateway: future data plane, health endpoint only in Phase 1
- control-plane: future management APIs, health endpoint only in Phase 1
- analytics-worker: future Kafka consumer, process skeleton only in Phase 1
- sample-backend: demo backend service, health endpoint only in Phase 1

Frontend:
- React + Vite + Tailwind skeleton
- Shows Phase 1 status and checks control-plane health honestly
- No dashboard features yet; dashboard is Phase 9
