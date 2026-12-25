import Redis from "ioredis";

const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days
const TUYA_STATE_TTL_SECONDS = 600; // 10 minutes
const SIRENE_REDIS_CHANNEL = "sirene:events";

export interface SireneEventPayload {
  action: "ACTIVATE" | "DEACTIVATE";
  rtId: string;
  triggeredByName?: string;
  timestamp: string;
  hardwareWarning?: string;
}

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

  globalForRedis.redis = client;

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

export async function isLoginRateLimited(email: string): Promise<boolean> {
  const redis = getRedisClient();
  const key = `ratelimit:login:email:${email.trim().toLowerCase()}`;
  const raw = await redis.get(key);
  return raw !== null && Number(raw) >= 5;
}

export async function recordFailedLoginAttempt(email: string): Promise<number> {
  const redis = getRedisClient();
  const key = `ratelimit:login:email:${email.trim().toLowerCase()}`;
  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, 900); // 15 menit
  }
  return count;
}

export async function clearFailedLoginAttempts(email: string): Promise<void> {
  const redis = getRedisClient();
  await redis.del(`ratelimit:login:email:${email.trim().toLowerCase()}`);
}

export async function storeTuyaOAuthState(
  state: string,
  userId: string
): Promise<void> {
  const redis = getRedisClient();
  await redis.set(`tuya:oauth:state:${state}`, userId, "EX", TUYA_STATE_TTL_SECONDS);
}

export async function consumeTuyaOAuthState(
  state: string
): Promise<string | null> {
  const redis = getRedisClient();
  const key = `tuya:oauth:state:${state}`;
  const results = await redis.multi().get(key).del(key).exec();
  const value = results?.[0]?.[1];
  return typeof value === "string" && value.length > 0 ? value : null;
}

export async function storeTuyaPendingSession(
  token: string,
  serializedPayload: string
): Promise<void> {
  const redis = getRedisClient();
  await redis.set(
    `tuya:oauth:pending:${token}`,
    serializedPayload,
    "EX",
    TUYA_STATE_TTL_SECONDS
  );
}

export async function getTuyaPendingSession(
  token: string
): Promise<string | null> {
  const redis = getRedisClient();
  return redis.get(`tuya:oauth:pending:${token}`);
}

export async function deleteTuyaPendingSession(token: string): Promise<void> {
  const redis = getRedisClient();
  await redis.del(`tuya:oauth:pending:${token}`);
}

export async function publishSireneEvent(
  payload: SireneEventPayload
): Promise<void> {
  const redis = getRedisClient();
  await redis.publish(SIRENE_REDIS_CHANNEL, JSON.stringify(payload));
}
