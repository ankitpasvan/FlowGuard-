/**
 * Client IP detection with trusted-proxy awareness.
 *
 * Hinglish: X-Forwarded-For header koi bhi fake bhej sakta hai. Agar hum
 * bina soche use trust kar lein to attacker har request me nayi fake IP
 * bhej kar IP block se bach jayega. Isliye sirf utne proxy hops trust
 * karte hain jitne humne khud configure kiye hain (default 0 = koi trust
 * nahi, sirf direct socket IP).
 */
export function normalizeIp(ip) {
  if (!ip) return ip;
  if (ip === '::1') return '127.0.0.1';
  return ip.startsWith('::ffff:') ? ip.slice(7) : ip;
}

export function getClientIp(req, trustedProxyHops = 0) {
  const directIp = normalizeIp(req.socket?.remoteAddress || req.ip);

  if (trustedProxyHops <= 0) {
    return directIp;
  }

  const forwarded = req.headers['x-forwarded-for'];
  if (!forwarded) return directIp;

  const chain = String(forwarded)
    .split(',')
    .map((part) => normalizeIp(part.trim()))
    .filter(Boolean);

  if (chain.length === 0) return directIp;

  // chain = [client, proxy1, proxy2...]; hum trustedProxyHops proxies
  // ko trust karte hain, isliye right se utne steps peeche wala IP asal
  // client ke sabse kareeb trusted entry hai.
  const index = Math.max(0, chain.length - trustedProxyHops);
  return chain[index];
}
