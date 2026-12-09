import Redis from "ioredis";

const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days

const globalForRedis = globalThis as unknown as {
  redis: Redis | undefined;
};

export function getRedisClient(): Redis {
  if (globalForRedis.redis) {
    return globalForRedis.redis;
  }

  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    throw new Error("REDIS_URL environment variable is not configured.");
  }

  const client = new Redis(redisUrl, {
    maxRetriesPerRequest: 2,
    lazyConnect: true,
  });

  client.on("error", (error) => {
    console.error("[Redis] Connection error:", error.message);
  });

  if (process.env.NODE_ENV !== "production") {
    globalForRedis.redis = client;
  }

  return client;
}

function sessionKey(userId: string, sessionId: string): string {
  return `session:${userId}:${sessionId}`;
}

export async function registerUserSession(
  userId: string,
  sessionId: string
): Promise<void> {
  const redis = getRedisClient();
  await redis.set(sessionKey(userId, sessionId), "1", "EX", SESSION_TTL_SECONDS);
}

export async function isUserSessionActive(
  userId: string,
  sessionId: string
): Promise<boolean> {
  const redis = getRedisClient();
  const exists = await redis.exists(sessionKey(userId, sessionId));
  return exists === 1;
}

export async function revokeUserSession(
  userId: string,
  sessionId: string
): Promise<void> {
  const redis = getRedisClient();
  await redis.del(sessionKey(userId, sessionId));
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  const redis = getRedisClient();
  const pattern = `session:${userId}:*`;
  let cursor = "0";

  do {
    const [nextCursor, keys] = await redis.scan(cursor, "MATCH", pattern, "COUNT", 100);
    cursor = nextCursor;
    if (keys.length > 0) {
      await redis.del(...keys);
    }
  } while (cursor !== "0");
}

/**
 * Increments a sliding/fixed window counter in Redis and checks whether attempts remain within limit.
 */
export async function checkRateLimit(
  key: string,
  maxAttempts: number,
  windowSeconds: number
): Promise<boolean> {
  const redis = getRedisClient();
  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, windowSeconds);
  }
  return count <= maxAttempts;
}
