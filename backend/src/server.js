import http from "node:http";
import cors from "cors";
import express from "express";
import { Server as SocketIOServer } from "socket.io";

import { config } from "./config.js";
import { RedisChatStore } from "./redisStore.js";
import { createRoutes } from "./routes.js";
import { registerSocketHandlers } from "./socketHandler.js";

const app = express();
const server = http.createServer(app);

const io = new SocketIOServer(server, {
  cors: {
    origin: config.corsOrigin,
    methods: ["GET", "POST", "PATCH", "DELETE"],
  },
});

const store = new RedisChatStore(config.redisUrl, {
  sessionTtlSeconds: config.sessionTtlSeconds,
});

app.use(cors({ origin: config.corsOrigin }));
app.use(express.json({ limit: "1mb" }));
app.use(createRoutes(store, io));

app.use((err, _req, res, _next) => {
  console.error("[Express] Unhandled error:", err);
  res.status(500).json({ error: err.message || "Internal server error" });
});

registerSocketHandlers(io, store);

async function start() {
  const redisReady = await store.ping();
  if (!redisReady) {
    throw new Error("Redis ping did not return PONG.");
  }
  console.log(`[Redis] Connected to ${config.redisUrl}`);

  server.listen(config.port, () => {
    console.log(`[Backend] Express + Socket.IO listening on http://127.0.0.1:${config.port}`);
    console.log(`[Backend] Using Python inference service at ${config.inferenceUrl}`);
  });
}

async function shutdown(signal) {
  console.log(`\n[Backend] Received ${signal}, shutting down cleanly...`);
  io.close();
  server.close(async () => {
    await store.close().catch(() => {});
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

start().catch((err) => {
  console.error("[Backend] Failed to start:", err.message);
  process.exit(1);
});
