/**
 * Auth endpoints ke liye simple in-memory rate limit.
 * Login/register par brute force rokne ke liye hai. Multi-instance
 * production me ye Redis par jana chahiye — gateway rate limiting
 * pehle se Redis par hai, ye sirf control-plane auth protection hai.
 */
const attempts = new Map();

export function authRateLimit({ windowMs = 15 * 60 * 1000, max = 20 } = {}) {
  return (req, res, next) => {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const entry = attempts.get(key);

    if (!entry || now - entry.startedAt > windowMs) {
      attempts.set(key, { count: 1, startedAt: now });
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      res.set('Retry-After', String(Math.ceil((entry.startedAt + windowMs - now) / 1000)));
      return res.status(429).json({
        success: false,
        error: {
          code: 'AUTH_RATE_LIMITED',
          message: 'Too many authentication attempts. Try again later.',
        },
      });
    }
    return next();
  };
}
