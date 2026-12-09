/**
 * Redis client with automatic fallback to in-memory mock.
 *
 * If a real Redis server is available (REDIS_HOST/REDIS_PORT), uses ioredis.
 * Otherwise falls back to ioredis-mock so the app works without Redis.
 */

import ioredis from 'ioredis';
import ioredisMock from 'ioredis-mock';

const REDIS_HOST = process.env.REDIS_HOST || '127.0.0.1';
const REDIS_PORT = parseInt(process.env.REDIS_PORT || '6379', 10);

const RedisClass = ioredis as any;
const RedisMockClass = ioredisMock as any;

let redisClient: any;
let isUsingMock = false;

export async function getRedis() {
  if (redisClient) return redisClient;

  try {
    // Try real Redis first
    redisClient = new RedisClass({
      host: REDIS_HOST,
      port: REDIS_PORT,
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null, // Don't retry - fail fast to fall back to mock
    });
    await redisClient.ping();
    console.log('[Redis] Connected to real Redis at', REDIS_HOST, ':', REDIS_PORT);
  } catch {
    // Fall back to mock
    redisClient = new RedisMockClass();
    isUsingMock = true;
    console.log('[Redis] Using in-memory mock (real Redis unavailable at', REDIS_HOST, ':', REDIS_PORT, ')');
  }

  return redisClient;
}

export function isUsingRedisMock(): boolean {
  return isUsingMock;
}

export default getRedis;
