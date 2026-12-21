import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  GATEWAY_PORT: z.coerce.number().int().positive().default(4000),
  CONTROL_PLANE_PORT: z.coerce.number().int().positive().default(4001),
  SAMPLE_BACKEND_PORT: z.coerce.number().int().positive().default(4002),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  MONGODB_URI: z.string().min(1).default('mongodb://localhost:27017/flowguard'),
  MONGODB_TEST_URI: z.string().min(1).default('mongodb://localhost:27017/flowguard_test'),
  REDIS_URL: z.string().min(1).default('redis://localhost:6379'),
  KAFKA_BROKERS: z.string().min(1).default('localhost:9092'),
  LOG_LEVEL: z.string().default('info'),
  JWT_SECRET: z.string().min(16).default('dev-only-flowguard-secret-change-me'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CONTROL_PLANE_URL: z.string().url().default('http://localhost:4001'),
  INTERNAL_API_TOKEN: z.string().min(16).default('dev-only-internal-token-change-me'),
  GATEWAY_SNAPSHOT_REFRESH_MS: z.coerce.number().int().positive().default(15000),
  GATEWAY_API_KEY_CACHE_MS: z.coerce.number().int().positive().default(60000),
  RATE_LIMIT_FAIL_MODE: z.enum(['open', 'closed']).default('open'),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
  ABUSE_WINDOW_MS: z.coerce.number().int().positive().default(300000),
  ABUSE_INVALID_KEY_THRESHOLD: z.coerce.number().int().positive().default(20),
  ABUSE_RATE_VIOLATION_THRESHOLD: z.coerce.number().int().positive().default(50),
  ABUSE_BLOCK_TTL_MS: z.coerce.number().int().positive().default(900000),
  CIRCUIT_FAILURE_THRESHOLD: z.coerce.number().int().positive().default(5),
  CIRCUIT_RESET_TIMEOUT_MS: z.coerce.number().int().positive().default(30000),
  ADAPTIVE_HIGH_LATENCY_MS: z.coerce.number().int().positive().default(500),
  ADAPTIVE_CRITICAL_LATENCY_MS: z.coerce.number().int().positive().default(1500),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

if (parsed.data.NODE_ENV === 'production') {
  if (parsed.data.JWT_SECRET === 'dev-only-flowguard-secret-change-me') {
    console.error('JWT_SECRET must be set to a strong secret in production');
    process.exit(1);
  }
  if (parsed.data.INTERNAL_API_TOKEN === 'dev-only-internal-token-change-me') {
    console.error('INTERNAL_API_TOKEN must be set to a strong secret in production');
    process.exit(1);
  }
}

export const env = parsed.data;
