import { Router } from "express";
import { processUserMessage } from "./chatService.js";
import { checkInferenceHealth } from "./inferenceClient.js";

export function createRoutes(store, io) {
  const router = Router();

  router.get("/health", async (_req, res) => {
    const result = {
      status: "ok",
      redis: "unknown",
      inference: "unknown",
    };

    try {
      result.redis = (await store.ping()) ? "connected" : "error";
    } catch (err) {
      result.redis = `error: ${err.message}`;
      result.status = "degraded";
    }

    try {
      const inf = await checkInferenceHealth();
      result.inference = inf.model_loaded ? "ready" : "loading";
      result.inferenceDetails = inf;
    } catch (err) {
      result.inference = `error: ${err.message}`;
      result.status = "degraded";
    }

    res.status(result.status === "ok" ? 200 : 503).json(result);
  });

  router.get("/api/sessions", async (_req, res, next) => {
    try {
      const sessions = await store.listSessions();
      res.json({ sessions });
    } catch (err) {
      next(err);
    }
  });

  router.post("/api/sessions", async (req, res, next) => {
    try {
      const session = await store.createSession(req.body?.title);
      const sessions = await store.listSessions();
      io.emit("sessions:list", { sessions });
      res.status(201).json({ session });
    } catch (err) {
      next(err);
    }
  });

  router.get("/api/sessions/:id", async (req, res, next) => {
    try {
      const data = await store.getSession(req.params.id);
      if (!data) {
        res.status(404).json({ error: "Session not found." });
        return;
      }
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.patch("/api/sessions/:id", async (req, res, next) => {
    try {
      const session = await store.renameSession(req.params.id, req.body?.title);
      if (!session) {
        res.status(404).json({ error: "Session not found." });
        return;
      }
      const sessions = await store.listSessions();
      io.emit("sessions:list", { sessions });
      res.json({ session });
    } catch (err) {
      if (err.message.includes("empty")) {
        res.status(400).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  router.delete("/api/sessions", async (_req, res, next) => {
    try {
      const clearedCount = await store.deleteAllSessions();
      const sessions = await store.listSessions();
      io.emit("sessions:list", { sessions });
      io.emit("session:cleared", { clearedCount });
      res.json({ cleared: true, clearedCount });
    } catch (err) {
      next(err);
    }
  });

  router.delete("/api/sessions/:id", async (req, res, next) => {
    try {
      const deleted = await store.deleteSession(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: "Session not found." });
        return;
      }
      const sessions = await store.listSessions();
      io.emit("sessions:list", { sessions });
      io.emit("session:deleted", { sessionId: req.params.id });
      res.json({ deleted: true, sessionId: req.params.id });
    } catch (err) {
      next(err);
    }
  });

  router.post("/api/sessions/:id/messages", async (req, res, next) => {
    try {
      const { message, options } = req.body || {};
      const result = await processUserMessage(store, {
        sessionId: req.params.id,
        message,
        options,
      });
      const sessions = await store.listSessions();
      io.emit("sessions:list", { sessions });
      res.json({
        sessionId: result.session.id,
        session: result.session,
        userMessage: result.userMessage,
        assistantMessage: result.assistantMessage,
        reply: result.assistantMessage.content,
        meta: result.meta,
      });
    } catch (err) {
      if (err.message.includes("empty")) {
        res.status(400).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  return router;
}
