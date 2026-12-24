# Phase 6 - IP Protection and Abuse Detection

## Kya banaya
- Manual IP blocks per tenant: create / list / revoke (unblock)
- Temporary (durationMinutes) ya permanent blocks, auto-expiry snapshot se
- Audit logs: ip_block.created, ip_block.revoked, auto-block events
- Trusted-proxy-aware client IP detection (X-Forwarded-For spoofing protection)
- Abuse rule 1: invalid API key attempts zyada -> global auto-block (Redis TTL)
- Abuse rule 2: rate-limit violations zyada -> tenant auto-block (Redis TTL)
- Blocked IP ko gateway 403 IP_BLOCKED deta hai

## X-Forwarded-For kyun blindly trust nahi karte
Ye header koi bhi fake bhej sakta hai. Agar trust kar liya to attacker
har request me nayi fake IP bhej kar block se bach jayega. Isliye
TRUST_PROXY_HOPS default 0 hai: sirf direct socket IP. Jab apna Nginx
saamne ho tab hops=1 set karo.

## APIs
- POST /api/v1/tenants/:tenantId/ip-blocks
- GET /api/v1/tenants/:tenantId/ip-blocks
- DELETE /api/v1/tenants/:tenantId/ip-blocks/:blockId
- GET /api/v1/tenants/:tenantId/audit-logs (owner/admin)

## Env config
TRUST_PROXY_HOPS, ABUSE_WINDOW_MS, ABUSE_INVALID_KEY_THRESHOLD,
ABUSE_RATE_VIOLATION_THRESHOLD, ABUSE_BLOCK_TTL_MS
