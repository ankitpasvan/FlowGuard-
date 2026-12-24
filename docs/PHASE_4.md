# Phase 4 - Rate Limiting Engine (Pure JavaScript)

All four algorithms are implemented by us in `backend/src/rate-limit-core/`,
with one common decision shape:

```js
{ allowed, algorithm, limit, remaining, retryAfterMs, resetAt }
```

## Algorithms

### 1. Token Bucket (`tokenBucket.js`)
Bucket me tokens, har request 1 token, fixed speed se refill.
Burst allowed up to capacity, long-term average = refill rate.
Best default for API plans.

### 2. Fixed Window (`fixedWindow.js`)
Har fixed window (jaise 1 minute) me limit tak requests.
Sabse simple, lekin boundary burst problem hai: window ke end par limit
aur next window ke start par limit, matlab short time me 2x traffic pass.

### 3. Sliding Window Counter (`slidingWindow.js`)
Current count + previous count ka weighted hissa.
Boundary burst smooth ho jata hai, memory O(1) per key.
Ye approximation hai; exact sliding log har timestamp store karta hai.

### 4. Leaky Bucket / GCRA (`leakyBucket.js`)
Requests queue nahi hoti. Sirf ek Theoretical Arrival Time (TAT) store hota hai.
Traffic smooth hota hai, state O(1), timers nahi chahiye.

## Policy Engine (`policyEngine.js`)
- Policy shape: `{ id, algorithm, limit, windowMs, capacity?, burst? }`
- Precedence: API key > route > tenant > plan default
- `planDefaultPolicy(plan)` plan ke requestsPerMinute se token-bucket banata hai
- `rateLimitHeaders(decision)` X-RateLimit-* aur Retry-After headers deta hai

## Benchmark
```bash
cd backend
npm run benchmark:rate-limit
```
In-memory single-process numbers milenge. Phase 5 me Redis Lua path
measure hoga aur gateway me 429 + headers wire honge.

## Interview one-liners
- Token bucket: burst + average rate, best for APIs.
- Fixed window: simple, boundary burst weakness.
- Sliding counter: smooth + O(1), approximate.
- GCRA: leaky smoothing, one timestamp state, no queue.
- Distributed problem: multiple gateway instances need shared state,
  isliye Phase 5 me Redis Lua atomic scripts.
