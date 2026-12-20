import { createHash } from 'node:crypto';

export class ApiKeyVerifier {
  constructor({ controlPlaneUrl, internalToken, cacheMs = 60000 }) {
    this.controlPlaneUrl = controlPlaneUrl.replace(/\/+$/, '');
    this.internalToken = internalToken;
    this.cacheMs = cacheMs;
    this.cache = new Map();
  }

  cacheKey(apiKey) {
    return createHash('sha256').update(apiKey).digest('hex');
  }

  async verify(apiKey) {
    if (!apiKey) return null;

    const key = this.cacheKey(apiKey);
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    const response = await fetch(`${this.controlPlaneUrl}/internal/verify-api-key`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-internal-token': this.internalToken,
      },
      body: JSON.stringify({ apiKey }),
    });

    if (!response.ok) {
      this.cache.set(key, { value: null, expiresAt: Date.now() + 5000 });
      return null;
    }

    const body = await response.json();
    const value = body.data;
    this.cache.set(key, { value, expiresAt: Date.now() + this.cacheMs });
    return value;
  }
}
