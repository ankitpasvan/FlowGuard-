import express from 'express';
import request from 'supertest';
import { authRateLimit } from '../src/common/middleware/authRateLimit.js';

describe('Phase 10 security hardening', () => {
  test('auth rate limit blocks after max attempts with 429', async () => {
    const app = express();
    app.post('/login', authRateLimit({ windowMs: 60000, max: 3 }), (req, res) => {
      res.json({ ok: true });
    });

    for (let i = 0; i < 3; i += 1) {
      const response = await request(app).post('/login');
      expect(response.status).toBe(200);
    }
    const blocked = await request(app).post('/login');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('AUTH_RATE_LIMITED');
    expect(blocked.headers['retry-after']).toBeTruthy();
  });
});
