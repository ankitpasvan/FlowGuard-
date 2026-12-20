/**
 * Redis Lua scripts for distributed rate limiting.
 *
 * Hinglish: Problem ye hai ki 3 gateway instances hain aur teeno ek saath
 * counter badhayein to race condition hogi. Lua script Redis ke andar
 * atomically chalti hai: poori script ek hi step me execute hoti hai,
 * beech me koi dusri request nahi ghus sakti. Isliye limit exact rehti hai.
 *
 * Har script return karti hai: { allowed, remaining, retryAfterMs, resetAt }
 */

export const TOKEN_BUCKET_LUA = `
local key = KEYS[1]
local capacity = tonumber(ARGV[1])
local refillPerMs = tonumber(ARGV[2])
local cost = tonumber(ARGV[3])
local now = tonumber(ARGV[4])

local data = redis.call('HMGET', key, 'tokens', 'lastRefillAt')
local tokens = tonumber(data[1])
local lastRefillAt = tonumber(data[2])

if tokens == nil then
  tokens = capacity
  lastRefillAt = now
end

local elapsed = math.max(0, now - lastRefillAt)
tokens = math.min(capacity, tokens + elapsed * refillPerMs)

local allowed = 0
if tokens >= cost then
  allowed = 1
  tokens = tokens - cost
end

redis.call('HMSET', key, 'tokens', tokens, 'lastRefillAt', now)
local ttlMs = math.ceil((capacity / refillPerMs))
redis.call('PEXPIRE', key, ttlMs)

local retryAfterMs = 0
if allowed == 0 then
  retryAfterMs = math.ceil((cost - tokens) / refillPerMs)
end
local resetAt = now + math.ceil((capacity - tokens) / refillPerMs)

return { allowed, math.floor(tokens), retryAfterMs, resetAt }
`;

export const FIXED_WINDOW_LUA = `
local key = KEYS[1]
local limit = tonumber(ARGV[1])
local cost = tonumber(ARGV[2])
local now = tonumber(ARGV[3])
local resetAt = tonumber(ARGV[4])

local count = tonumber(redis.call('GET', key) or '0')
local allowed = 0

if count + cost <= limit then
  allowed = 1
  count = redis.call('INCRBY', key, cost)
  if count == cost then
    redis.call('PEXPIRE', key, math.max(1, resetAt - now))
  end
end

local retryAfterMs = 0
if allowed == 0 then
  retryAfterMs = math.max(0, resetAt - now)
end

return { allowed, math.max(0, limit - count), retryAfterMs, resetAt }
`;

export const SLIDING_WINDOW_LUA = `
local currentKey = KEYS[1]
local previousKey = KEYS[2]
local limit = tonumber(ARGV[1])
local cost = tonumber(ARGV[2])
local now = tonumber(ARGV[3])
local windowMs = tonumber(ARGV[4])
local windowStart = tonumber(ARGV[5])

local currentCount = tonumber(redis.call('GET', currentKey) or '0')
local previousCount = tonumber(redis.call('GET', previousKey) or '0')

local elapsed = now - windowStart
local previousWeight = 1 - (elapsed / windowMs)
local estimate = previousCount * previousWeight + currentCount

local allowed = 0
if estimate + cost <= limit then
  allowed = 1
  currentCount = redis.call('INCRBY', currentKey, cost)
  if currentCount == cost then
    redis.call('PEXPIRE', currentKey, windowMs * 2)
  end
  estimate = estimate + cost
end

local resetAt = windowStart + windowMs
local retryAfterMs = 0
if allowed == 0 then
  if previousCount > 0 and currentCount + cost <= limit then
    local maxWeight = (limit - cost - currentCount) / previousCount
    local elapsedNeeded = windowMs * (1 - maxWeight)
    retryAfterMs = math.max(1, math.ceil(elapsedNeeded - elapsed))
  else
    retryAfterMs = math.max(0, resetAt - now)
  end
end

local remaining = math.max(0, math.floor(limit - estimate))
return { allowed, remaining, retryAfterMs, resetAt }
`;

export const LEAKY_BUCKET_LUA = `
local key = KEYS[1]
local emissionIntervalMs = tonumber(ARGV[1])
local toleranceMs = tonumber(ARGV[2])
local burst = tonumber(ARGV[3])
local cost = tonumber(ARGV[4])
local now = tonumber(ARGV[5])

local tat = tonumber(redis.call('GET', key) or tostring(now))
local earliestAllowedAt = tat - toleranceMs
local allowed = 0

if now >= earliestAllowedAt then
  allowed = 1
  tat = math.max(now, tat) + emissionIntervalMs * cost
  redis.call('SET', key, tat, 'PX', math.ceil(toleranceMs + emissionIntervalMs * burst + 1000))
end

local remaining = 0
if allowed == 1 then
  remaining = math.max(0, math.min(burst,
    math.floor((toleranceMs - (tat - now)) / emissionIntervalMs) + 1))
end

local retryAfterMs = 0
if allowed == 0 then
  retryAfterMs = math.ceil(earliestAllowedAt - now)
end

return { allowed, remaining, retryAfterMs, math.ceil(tat) }
`;
