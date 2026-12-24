# Phase 5 - Distributed Rate Limiting with Redis Lua

## Kya banaya
- Redis Lua scripts chaaron algorithms ke liye (`redisScripts.js`)
- `RedisRateLimiter` jo policy ke hisaab se sahi script chalata hai
- Policy CRUD APIs: tenant / route / API key scope policies
- Snapshot me har route ki resolved policy (route > tenant > plan)
- API key verify response me API-key policy (sabse upar precedence)
- Gateway me enforcement: limit cross = 429 + X-RateLimit headers + Retry-After
- Monthly quota per API key (plan ke hisaab se)
- Redis down ho to fail-open (default) ya fail-closed, env se configurable

## Kyun Lua script?
Teen gateway instances ek saath counter check karke badhayein to race
condition hogi: teeno ko lagega jagah hai, limit cross ho jayegi.
Lua script Redis ke andar atomically chalti hai — poori script ek step
me, beech me koi dusri request nahi. Isliye limit total exact rehti hai.

## Proof test
3 gateway instances, limit 100, total 150 requests bheje.
Result: exactly 100 allowed, 50 rejected (429). Per-instance limiter
hota to 300 tak pass ho sakte the.

## Redis kahan chal raha hai
Laptop par Docker engine unstable hai, isliye dev ke liye Redis ka
native Windows port (5.0.14.1) `C:\Users\ASUS\Tools\Redis` me
chalaya gaya hai, port 6379. Docker Compose file production route ke
liye ready hai; Docker theek hote hi wahi use hoga.

Redis start karne ke liye:
```
C:\Users\ASUS\Tools\Redis\redis-server.exe flowguard-redis.conf
```
(Working directory wahi folder rakho jahan conf hai.)

## Policy APIs
- POST /api/v1/tenants/:tenantId/policies
- GET /api/v1/tenants/:tenantId/policies
- PATCH /api/v1/tenants/:tenantId/policies/:policyId
- DELETE /api/v1/tenants/:tenantId/policies/:policyId

Example body:
```json
{
  "scopeType": "route",
  "scopeId": "<routeId>",
  "algorithm": "token-bucket",
  "limit": 100,
  "windowMs": 60000
}
```
