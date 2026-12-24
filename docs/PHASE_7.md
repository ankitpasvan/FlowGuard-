# Phase 7 - Kafka Traffic Analytics

## Kya banaya
- Gateway har request ka event Kafka topic `flowguard.traffic-events` par bhejta hai
- Publish fire-and-forget hai: Kafka down ho to event drop, request kabhi fail nahi
- Analytics worker consumer events ko hourly aggregates me badalta hai (MongoDB)
- Idempotent processing: duplicate eventId dobara count nahi hota
- Kharab events DLQ topic `flowguard.traffic-events.dlq` me jate hain
- Analytics APIs: summary aur timeseries

## Kyun Kafka, seedha MongoDB kyun nahi?
Gateway har request par MongoDB likhe to latency badhegi aur DB bottleneck
banega. Kafka beech me buffer hai: gateway event phenk kar aage badhta hai,
worker apni speed se process karta hai. Traffic spike aaye to events queue
me rahenge, khoyenge nahi.

## Kafka kahan chal raha hai
Docker unstable hai, isliye native Kafka 4.4.0 (KRaft, bina ZooKeeper)
`C:\Users\ASUS\Tools\Kafka` me chal raha hai, localhost:9092.
Scheduled task FlowGuardKafka login par auto-start karta hai.
Single-node RF=1 sirf dev ke liye hai; production Compose se hoga.

## APIs
- GET /api/v1/tenants/:tenantId/analytics/summary
- GET /api/v1/tenants/:tenantId/analytics/timeseries

## Worker chalana
```
cd backend
npm run dev:worker
```
