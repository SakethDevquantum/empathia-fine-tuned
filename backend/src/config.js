import dotenv from "dotenv";

dotenv.config();

function parseCorsOrigin(rawOrigin) {
  if (!rawOrigin || rawOrigin.trim() === "*") {
    return true;
  }
  const origins = rawOrigin
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return origins.length === 1 ? origins[0] : origins;
}

export const config = {
  port: Number(process.env.PORT) || 5000,
  corsOrigin: parseCorsOrigin(process.env.CORS_ORIGIN),
  redisUrl: process.env.REDIS_URL || "redis://127.0.0.1:6379",
  inferenceUrl: (process.env.INFERENCE_URL || "http://127.0.0.1:8000").replace(/\/+$/, ""),
  inferenceTimeoutMs: Number(process.env.INFERENCE_TIMEOUT_MS) || 60000,
  maxHistoryTurns: Number(process.env.MAX_HISTORY_TURNS) || 20,
  sessionTtlSeconds: Number(process.env.SESSION_TTL_SECONDS) || 0,
};
