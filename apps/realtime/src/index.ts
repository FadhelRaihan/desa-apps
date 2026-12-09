import "dotenv/config";
import Redis from "ioredis";
import type { SireneEventPayload } from "./sirene.types.js";
import { createSocketServer } from "./socket.server.js";

const SIRENE_CHANNEL = "sirene:events";

function startRealtimeService(): void {
  const port = Number(process.env.REALTIME_PORT ?? 3001);
  const redisUrl = process.env.REDIS_URL;
  const corsOrigin = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  if (!redisUrl) {
    throw new Error("REDIS_URL environment variable is required.");
  }

  const subscriber = new Redis(redisUrl);
  const { httpServer, io } = createSocketServer(corsOrigin);

  subscriber.on("error", (error) => {
    console.error("[Redis] Subscriber error:", error.message);
  });

  subscriber.subscribe(SIRENE_CHANNEL, (error) => {
    if (error) {
      console.error("[Redis] Failed to subscribe:", error.message);
      process.exit(1);
    }
    console.log(`[Redis] Subscribed to channel ${SIRENE_CHANNEL}`);
  });

  subscriber.on("message", (_channel, rawMessage) => {
    try {
      const payload = JSON.parse(rawMessage) as SireneEventPayload;
      if (!payload.rtId || !payload.action) {
        console.warn("[Realtime] Ignoring malformed sirene payload.");
        return;
      }

      io.to(`rt:${payload.rtId}`).emit("sirene:update", payload);
    } catch (error) {
      console.error("[Realtime] Failed to process Redis message:", error);
    }
  });

  httpServer.listen(port, () => {
    console.log(`[Realtime] Listening on port ${port}`);
  });

  const shutdown = async () => {
    console.log("[Realtime] Shutting down...");
    await subscriber.quit();
    io.close();
    httpServer.close();
    process.exit(0);
  };

  process.on("SIGINT", () => {
    void shutdown();
  });
  process.on("SIGTERM", () => {
    void shutdown();
  });
}

startRealtimeService();
