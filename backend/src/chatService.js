import { config } from "./config.js";
import { requestModelReply } from "./inferenceClient.js";
import { classifyPromptMetadata } from "./promptMetadata.js";

export async function processUserMessage(
  store,
  { sessionId, message, options = {}, onUserSaved }
) {
  const trimmed = typeof message === "string" ? message.trim() : "";
  if (!trimmed) {
    throw new Error("Message cannot be empty.");
  }

  let activeSession = await store.getSessionMeta(sessionId);
  if (!activeSession) {
    activeSession = await store.createSession();
  }

  const rawHistory = await store.getMessages(activeSession.id, config.maxHistoryTurns);
  const inferenceHistory = rawHistory.map((turn) => ({
    role: turn.role === "user" ? "user" : "assistant",
    content: turn.text ?? turn.content ?? "",
  }));

  const promptMeta = classifyPromptMetadata(trimmed);

  const { session: sessionAfterUser, message: userMessage } = await store.appendMessage(
    activeSession.id,
    "user",
    trimmed,
    {
      detectedTone: promptMeta.detectedTone,
      category: promptMeta.category,
      reliefTechnique: promptMeta.reliefTechnique,
    }
  );

  if (onUserSaved) {
    await onUserSaved({ session: sessionAfterUser, userMessage });
  }

  const generation = await requestModelReply({
    message: trimmed,
    history: inferenceHistory,
    options,
  });

  const { session: updatedSession, message: assistantMessage } =
    await store.appendMessage(activeSession.id, "model", generation.reply, {
      reflectionTag: promptMeta.reflectionTag,
      groundingStep: promptMeta.groundingStep,
    });

  return {
    session: updatedSession,
    userMessage,
    assistantMessage,
    meta: {
      promptTokens: generation.prompt_tokens,
      completionTokens: generation.completion_tokens,
      historyTurnsUsed: generation.history_turns_used,
    },
  };
}
