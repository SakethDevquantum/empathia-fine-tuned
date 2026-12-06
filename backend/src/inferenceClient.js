import { config } from "./config.js";

export async function checkInferenceHealth() {
  const response = await fetch(`${config.inferenceUrl}/health`, {
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) {
    throw new Error(`Inference health check failed with status ${response.status}`);
  }
  return response.json();
}

export async function requestModelReply({ message, history = [], options = {} }) {
  const payload = {
    message,
    history: history.map((turn) => ({
      role: turn.role,
      content: turn.content,
    })),
    ...(options.maxNewTokens !== undefined && { max_new_tokens: options.maxNewTokens }),
    ...(options.doSample !== undefined && { do_sample: options.doSample }),
    ...(options.temperature !== undefined && { temperature: options.temperature }),
    ...(options.topP !== undefined && { top_p: options.topP }),
    ...(options.repetitionPenalty !== undefined && {
      repetition_penalty: options.repetitionPenalty,
    }),
  };

  const response = await fetch(`${config.inferenceUrl}/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(config.inferenceTimeoutMs),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new Error(
      `Inference server error (${response.status}): ${errorBody || response.statusText}`
    );
  }

  return response.json();
}
