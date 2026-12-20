import Redis from 'ioredis';
import { env } from '../config/env.js';

let client = null;

export function getRedisClient(log) {
  if (client) return client;

  client = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    retryStrategy: (times) => Math.min(times * 200, 2000),
  });

  client.on('error', (error) => {
    log?.error({ err: error }, 'Redis client error');
  });
  client.on('connect', () => {
    log?.info('Redis connected');
  });

  client.connect().catch((error) => {
    log?.error({ err: error }, 'Redis initial connect failed');
  });

  return client;
}

export function closeRedisClient() {
  if (client) {
    client.disconnect();
    client = null;
  }
}
