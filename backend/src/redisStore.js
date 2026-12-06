import { randomUUID } from "node:crypto";
import Redis from "ioredis";

const SESSIONS_INDEX_KEY = "empathia:sessions";
const metaKey = (sessionId) => `empathia:session:${sessionId}:meta`;
const messagesKey = (sessionId) => `empathia:session:${sessionId}:messages`;

function buildDefaultTitle(text, maxWords = 4) {
  const cleaned = String(text || "").trim().replace(/\s+/g, " ");
  if (!cleaned) {
    return "New chat";
  }
  const words = cleaned.split(" ");
  if (words.length <= maxWords && cleaned.length <= 24) {
    return cleaned;
  }
  const shortWords = words.slice(0, maxWords).join(" ");
  if (shortWords.length > 24) {
    return `${shortWords.slice(0, 21).trim()}...`;
  }
  return `${shortWords}...`;
}

function formatTimeLabel(timestampMs) {
  return new Date(timestampMs).toTimeString().slice(0, 5);
}

function hydrateSessionMeta(raw) {
  if (!raw || !raw.id) {
    return null;
  }
  return {
    id: raw.id,
    title: raw.title || "New chat",
    category: raw.category || "Recent Chat",
    moodState: raw.moodState || "Seeking Calm",
    reliefTechnique: raw.reliefTechnique || "Active Empathetic Listening",
    createdAt: Number(raw.createdAt) || Date.now(),
    updatedAt: Number(raw.updatedAt) || Date.now(),
    messageCount: Number(raw.messageCount) || 0,
  };
}

function parseMessageList(rawItems) {
  const messages = [];
  for (const raw of rawItems || []) {
    try {
      const parsed = JSON.parse(raw);
      messages.push({
        ...parsed,
        text: parsed.text ?? parsed.content ?? "",
        content: parsed.content ?? parsed.text ?? "",
      });
    } catch {
      // Skip corrupted entry without failing session load
    }
  }
  return messages;
}

export class RedisChatStore {
  constructor(redisUrl, { sessionTtlSeconds = 0 } = {}) {
    this.sessionTtlSeconds = sessionTtlSeconds;
    this.redis = new Redis(redisUrl, {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
    });

    this.redis.on("error", (err) => {
      console.error("[Redis] Connection error:", err.message);
    });
  }

  async ping() {
    const response = await this.redis.ping();
    return response === "PONG";
  }

  async close() {
    await this.redis.quit();
  }

  async _applyOptionalTtl(pipeline, sessionId) {
    if (this.sessionTtlSeconds > 0) {
      pipeline.expire(metaKey(sessionId), this.sessionTtlSeconds);
      pipeline.expire(messagesKey(sessionId), this.sessionTtlSeconds);
    }
  }

  async createSession(title = "New chat", initialMeta = {}) {
    const id = randomUUID();
    const now = Date.now();
    const cleanTitle = (title || "New chat").trim() || "New chat";
    const category = initialMeta.category || "Recent Chat";
    const moodState = initialMeta.moodState || "Seeking Calm";
    const reliefTechnique = initialMeta.reliefTechnique || "Active Empathetic Listening";

    const pipeline = this.redis.pipeline();
    pipeline.hset(metaKey(id), {
      id,
      title: cleanTitle,
      category,
      moodState,
      reliefTechnique,
      createdAt: String(now),
      updatedAt: String(now),
      messageCount: "0",
    });
    pipeline.zadd(SESSIONS_INDEX_KEY, now, id);
    await this._applyOptionalTtl(pipeline, id);
    await pipeline.exec();

    return {
      id,
      title: cleanTitle,
      category,
      moodState,
      reliefTechnique,
      createdAt: now,
      updatedAt: now,
      messageCount: 0,
      messages: [],
    };
  }

  async getSessionMeta(sessionId) {
    if (!sessionId) {
      return null;
    }
    const raw = await this.redis.hgetall(metaKey(sessionId));
    return hydrateSessionMeta(raw);
  }

  async listSessions({ includeMessages = true } = {}) {
    const sessionIds = await this.redis.zrevrange(SESSIONS_INDEX_KEY, 0, -1);
    if (sessionIds.length === 0) {
      return [];
    }

    const pipeline = this.redis.pipeline();
    for (const id of sessionIds) {
      pipeline.hgetall(metaKey(id));
      if (includeMessages) {
        pipeline.lrange(messagesKey(id), 0, -1);
      }
    }
    const results = await pipeline.exec();

    const sessions = [];
    const staleIds = [];
    const stride = includeMessages ? 2 : 1;

    for (let i = 0; i < sessionIds.length; i += 1) {
      const metaResult = results[i * stride];
      if (!metaResult || metaResult[0]) {
        continue;
      }
      const meta = hydrateSessionMeta(metaResult[1]);
      if (!meta) {
        staleIds.push(sessionIds[i]);
        continue;
      }

      if (includeMessages) {
        const msgResult = results[i * stride + 1];
        const rawMessages = msgResult && !msgResult[0] ? msgResult[1] : [];
        sessions.push({ ...meta, messages: parseMessageList(rawMessages) });
      } else {
        sessions.push(meta);
      }
    }

    if (staleIds.length > 0) {
      await this.redis.zrem(SESSIONS_INDEX_KEY, ...staleIds);
    }

    return sessions;
  }

  async getMessages(sessionId, limit = 0) {
    const start = limit > 0 ? -limit : 0;
    const rawItems = await this.redis.lrange(messagesKey(sessionId), start, -1);
    return parseMessageList(rawItems);
  }

  async getSession(sessionId) {
    const meta = await this.getSessionMeta(sessionId);
    if (!meta) {
      return null;
    }
    const messages = await this.getMessages(sessionId);
    return { session: { ...meta, messages }, messages };
  }

  async appendMessage(sessionId, role, text, extraFields = {}) {
    let meta = await this.getSessionMeta(sessionId);
    if (!meta) {
      meta = await this.createSession(
        role === "user" ? buildDefaultTitle(text) : "New chat"
      );
      sessionId = meta.id;
    }

    const now = Date.now();
    const message = {
      id: randomUUID(),
      role,
      text,
      content: text,
      timestamp: formatTimeLabel(now),
      createdAt: now,
      ...extraFields,
    };

    const nextCount = meta.messageCount + 1;
    const isDefaultTitle = meta.title === "New chat" || meta.title === "New Chat";
    const nextTitle =
      role === "user" && meta.messageCount === 0 && isDefaultTitle
        ? buildDefaultTitle(text)
        : meta.title;
    const nextCategory = extraFields.category || meta.category;
    const nextMoodState = extraFields.detectedTone || meta.moodState;
    const nextReliefTechnique = extraFields.reliefTechnique || meta.reliefTechnique;

    const pipeline = this.redis.pipeline();
    pipeline.rpush(messagesKey(sessionId), JSON.stringify(message));
    pipeline.hset(metaKey(sessionId), {
      title: nextTitle,
      category: nextCategory,
      moodState: nextMoodState,
      reliefTechnique: nextReliefTechnique,
      updatedAt: String(now),
      messageCount: String(nextCount),
    });
    pipeline.zadd(SESSIONS_INDEX_KEY, now, sessionId);
    await this._applyOptionalTtl(pipeline, sessionId);
    await pipeline.exec();

    const updatedSession = {
      ...meta,
      title: nextTitle,
      category: nextCategory,
      moodState: nextMoodState,
      reliefTechnique: nextReliefTechnique,
      updatedAt: now,
      messageCount: nextCount,
    };

    return { session: updatedSession, message };
  }

  async renameSession(sessionId, title) {
    const meta = await this.getSessionMeta(sessionId);
    if (!meta) {
      return null;
    }
    const cleanTitle = (title || "").trim();
    if (!cleanTitle) {
      throw new Error("Session title cannot be empty.");
    }
    const now = Date.now();
    const pipeline = this.redis.pipeline();
    pipeline.hset(metaKey(sessionId), {
      title: cleanTitle,
      updatedAt: String(now),
    });
    pipeline.zadd(SESSIONS_INDEX_KEY, now, sessionId);
    await pipeline.exec();

    return { ...meta, title: cleanTitle, updatedAt: now };
  }

  async deleteSession(sessionId) {
    const pipeline = this.redis.pipeline();
    pipeline.zrem(SESSIONS_INDEX_KEY, sessionId);
    pipeline.del(metaKey(sessionId), messagesKey(sessionId));
    const results = await pipeline.exec();
    const removedFromIndex = results?.[0]?.[1] ?? 0;
    const deletedKeys = results?.[1]?.[1] ?? 0;
    return removedFromIndex > 0 || deletedKeys > 0;
  }

  async deleteAllSessions() {
    const sessionIds = await this.redis.zrange(SESSIONS_INDEX_KEY, 0, -1);
    const pipeline = this.redis.pipeline();
    pipeline.del(SESSIONS_INDEX_KEY);
    for (const id of sessionIds) {
      pipeline.del(metaKey(id), messagesKey(id));
    }
    await pipeline.exec();
    return sessionIds.length;
  }
}
