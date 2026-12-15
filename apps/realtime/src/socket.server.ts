import { createServer, type Server as HttpServer } from "node:http";
import { Server as SocketIOServer } from "socket.io";

export interface SocketServerHandle {
  httpServer: HttpServer;
  io: SocketIOServer;
}

export function createSocketServer(corsOrigin: string): SocketServerHandle {
  const httpServer = createServer((req, res) => {
    if (req.url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "ok", service: "desa-apps-realtime" }));
      return;
    }

    res.writeHead(404);
    res.end();
  });

  const io = new SocketIOServer(httpServer, {
    path: "/socket.io",
    cors: {
      origin: corsOrigin || true,
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  io.on("connection", (socket) => {
    const rtId = socket.handshake.auth?.rtId;
    if (typeof rtId === "string" && rtId.trim().length > 0) {
      const room = `rt:${rtId.trim()}`;
      void socket.join(room);
      console.log(`[Socket.io] Client ${socket.id} joined ${room}`);
    }

    socket.on("error", (error) => {
      console.error("[Socket.io] Socket error:", error.message);
    });
  });

  return { httpServer, io };
}
