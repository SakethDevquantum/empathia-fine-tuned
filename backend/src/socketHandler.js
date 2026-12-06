import { processUserMessage } from "./chatService.js";

function sessionRoom(sessionId) {
  return `session:${sessionId}`;
}

function sendAck(ack, payload) {
  if (typeof ack === "function") {
    ack(payload);
  }
}

export function registerSocketHandlers(io, store) {
  async function broadcastSessions(target = io) {
    const sessions = await store.listSessions();
    target.emit("sessions:list", { sessions });
    return sessions;
  }

  io.on("connection", async (socket) => {
    console.log(`[Socket.IO] Client connected: ${socket.id}`);

    try {
      await broadcastSessions(socket);
    } catch (err) {
      socket.emit("chat:error", { message: err.message });
    }

    socket.on("session:list", async (_payload, ack) => {
      try {
        const sessions = await broadcastSessions(socket);
        sendAck(ack, { ok: true, sessions });
      } catch (err) {
        sendAck(ack, { ok: false, error: err.message });
      }
    });

    socket.on("session:create", async (payload = {}, ack) => {
      try {
        const session = await store.createSession(payload?.title);
        socket.join(sessionRoom(session.id));
        await broadcastSessions(io);
        socket.emit("session:created", { session });
        sendAck(ack, { ok: true, session });
      } catch (err) {
        sendAck(ack, { ok: false, error: err.message });
      }
    });

    socket.on("session:load", async ({ sessionId } = {}, ack) => {
      try {
        if (!sessionId) {
          throw new Error("sessionId is required.");
        }
        const data = await store.getSession(sessionId);
        if (!data) {
          throw new Error(`Session not found: ${sessionId}`);
        }
        socket.join(sessionRoom(sessionId));
        socket.emit("session:history", data);
        sendAck(ack, { ok: true, ...data });
      } catch (err) {
        sendAck(ack, { ok: false, error: err.message });
      }
    });

    socket.on("session:rename", async ({ sessionId, title } = {}, ack) => {
      try {
        const session = await store.renameSession(sessionId, title);
        if (!session) {
          throw new Error(`Session not found: ${sessionId}`);
        }
        await broadcastSessions(io);
        sendAck(ack, { ok: true, session });
      } catch (err) {
        sendAck(ack, { ok: false, error: err.message });
      }
    });

    socket.on("session:delete", async ({ sessionId } = {}, ack) => {
      try {
        if (!sessionId) {
          throw new Error("sessionId is required.");
        }
        const deleted = await store.deleteSession(sessionId);
        socket.leave(sessionRoom(sessionId));
        await broadcastSessions(io);
        io.emit("session:deleted", { sessionId });
        sendAck(ack, { ok: true, deleted, sessionId });
      } catch (err) {
        sendAck(ack, { ok: false, error: err.message });
      }
    });

    socket.on("session:clear_all", async (_payload, ack) => {
      try {
        const clearedCount = await store.deleteAllSessions();
        await broadcastSessions(io);
        io.emit("session:cleared", { clearedCount });
        sendAck(ack, { ok: true, clearedCount });
      } catch (err) {
        sendAck(ack, { ok: false, error: err.message });
      }
    });

    socket.on("chat:send", async (payload = {}, ack) => {
      const { sessionId, message, options = {} } = payload || {};
      let activeSessionId = sessionId || null;

      try {
        const result = await processUserMessage(store, {
          sessionId: activeSessionId,
          message,
          options,
          onUserSaved: async ({ session, userMessage }) => {
            activeSessionId = session.id;
            socket.join(sessionRoom(session.id));
            if (!sessionId) {
              socket.emit("session:created", { session });
            }
            io.to(sessionRoom(session.id)).emit("chat:user_message", {
              sessionId: session.id,
              message: userMessage,
            });
            io.to(sessionRoom(session.id)).emit("chat:typing", {
              sessionId: session.id,
              isTyping: true,
            });
            await broadcastSessions(io);
          },
        });

        io.to(sessionRoom(result.session.id)).emit("chat:typing", {
          sessionId: result.session.id,
          isTyping: false,
        });
        io.to(sessionRoom(result.session.id)).emit("chat:message", {
          sessionId: result.session.id,
          userMessage: result.userMessage,
          assistantMessage: result.assistantMessage,
          meta: result.meta,
        });
        await broadcastSessions(io);

        sendAck(ack, {
          ok: true,
          sessionId: result.session.id,
          session: result.session,
          userMessage: result.userMessage,
          assistantMessage: result.assistantMessage,
          reply: result.assistantMessage.content,
          meta: result.meta,
        });
      } catch (err) {
        if (activeSessionId) {
          io.to(sessionRoom(activeSessionId)).emit("chat:typing", {
            sessionId: activeSessionId,
            isTyping: false,
          });
        }
        socket.emit("chat:error", {
          sessionId: activeSessionId,
          message: err.message,
        });
        sendAck(ack, { ok: false, error: err.message });
      }
    });

    socket.on("disconnect", (reason) => {
      console.log(`[Socket.IO] Client disconnected (${socket.id}): ${reason}`);
    });
  });
}
