import http from 'k6/http';
import { check } from 'k6';

// Usage:
// FLOWGUARD_API_KEY=fg_live_... k6 run infra/k6/gateway-load.js
export const options = {
  stages: [
    { duration: '10s', target: 20 },
    { duration: '30s', target: 50 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.05'],
    http_req_duration: ['p(95)<500'],
  },
};

export default function () {
  const response = http.get(
    `${__ENV.FLOWGUARD_GATEWAY_URL || 'http://localhost:4000'}/api/users`,
    { headers: { 'x-api-key': __ENV.FLOWGUARD_API_KEY } },
  );
  check(response, {
    'status is 200 or 429': (r) => r.status === 200 || r.status === 429,
  });
}
