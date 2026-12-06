import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { io as createClient } from "socket.io-client";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:5000";
const INFERENCE_URL = process.env.INFERENCE_URL || "http://127.0.0.1:8000";

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForHealth(url, checkFn, timeoutMs = 90000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const body = await res.json();
        if (checkFn(body)) {
          return body;
        }
      }
    } catch {
      // retry until ready
    }
    await delay(1000);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function connectSocket(url) {
  return new Promise((resolve, reject) => {
    const socket = createClient(url, { transports: ["websocket"] });
    const timer = setTimeout(() => {
      socket.close();
      reject(new Error("Timed out connecting Socket.IO client"));
    }, 10000);

    let initialSessions = null;
    socket.once("sessions:list", (data) => {
      initialSessions = data.sessions;
    });

    socket.once("connect", async () => {
      await delay(200);
      clearTimeout(timer);
      resolve({ socket, getInitialSessions: () => initialSessions });
    });

    socket.once("connect_error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

function emitWithAck(socket, event, payload) {
  return new Promise((resolve, reject) => {
    socket.emit(event, payload, (response) => {
      if (!response?.ok) {
        reject(new Error(response?.error || `${event} failed`));
        return;
      }
      resolve(response);
    });
  });
}

function startBackendProcess() {
  const child = spawn(process.execPath, ["src/server.js"], {
    cwd: new URL(".", import.meta.url),
    env: { ...process.env, INFERENCE_URL },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (d) => process.stdout.write(`[backend] ${d}`));
  child.stderr.on("data", (d) => process.stderr.write(`[backend:err] ${d}`));
  return child;
}

async function stopBackendProcess(child) {
  if (!child || child.exitCode !== null) {
    return;
  }
  child.kill("SIGTERM");
  await new Promise((resolve) => {
    child.once("exit", resolve);
    setTimeout(() => {
      child.kill("SIGKILL");
      resolve();
    }, 5000);
  });
}

async function run() {
  console.log("1. Checking Python inference server readiness...");
  const infHealth = await waitForHealth(
    `${INFERENCE_URL}/health`,
    (b) => b.model_loaded === true,
    120000
  );
  console.log("   Inference ready:", infHealth);

  console.log("2. Starting Node.js backend (Run #1)...");
  let backend = startBackendProcess();
  try {
    const backendHealth = await waitForHealth(
      `${BACKEND_URL}/health`,
      (b) => b.redis === "connected" && b.inference === "ready",
      15000
    );
    console.log("   Backend health:", backendHealth);

    const client1 = await connectSocket(BACKEND_URL);
    const createdA = await emitWithAck(client1.socket, "session:create", {
      title: "Pet Grief Chat",
    });
    const createdB = await emitWithAck(client1.socket, "session:create", {
      title: "Work Stress Chat",
    });
    const sessionAId = createdA.session.id;
    const sessionBId = createdB.session.id;
    console.log(`   Created sessions A=${sessionAId} and B=${sessionBId}`);

    const typingStates = [];
    client1.socket.on("chat:typing", ({ sessionId, isTyping }) => {
      if (sessionId === sessionAId) {
        typingStates.push(isTyping);
      }
    });

    console.log("3. Testing multi-turn conversation memory in Session A...");
    const turn1 = await emitWithAck(client1.socket, "chat:send", {
      sessionId: sessionAId,
      message: "My dog Buddy passed away yesterday and I feel heartbroken.",
      options: { doSample: false },
    });
    assert.ok(turn1.reply.length > 0, "Expected non-empty reply on turn 1");
    assert.equal(turn1.meta.historyTurnsUsed, 0, "Turn 1 should have 0 prior history turns");
    console.log("   Session A Turn 1 reply:", turn1.reply);

    const turn2 = await emitWithAck(client1.socket, "chat:send", {
      sessionId: sessionAId,
      message: "I keep expecting to hear his paws on the floor.",
      options: { doSample: false },
    });
    assert.equal(
      turn2.meta.historyTurnsUsed,
      2,
      "Turn 2 should include prior user + assistant turns from Redis"
    );
    console.log("   Session A Turn 2 reply (with memory):", turn2.reply);
    assert.ok(
      typingStates.includes(true) && typingStates.includes(false),
      "Expected chat:typing true and false events"
    );

    console.log("4. Testing isolated session memory in Session B...");
    const turnB1 = await emitWithAck(client1.socket, "chat:send", {
      sessionId: sessionBId,
      message: "Work deadlines are crushing me and I cannot sleep.",
      options: { doSample: false },
    });
    assert.equal(
      turnB1.meta.historyTurnsUsed,
      0,
      "Session B should not share memory from Session A"
    );
    console.log("   Session B Turn 1 reply:", turnB1.reply);

    client1.socket.close();

    console.log("5. Restarting Node.js backend to verify Redis cache persistence...");
    await stopBackendProcess(backend);
    backend = startBackendProcess();
    await waitForHealth(
      `${BACKEND_URL}/health`,
      (b) => b.redis === "connected" && b.inference === "ready",
      15000
    );

    const client2 = await connectSocket(BACKEND_URL);
    const sessionsOnReconnect = client2.getInitialSessions();
    assert.ok(Array.isArray(sessionsOnReconnect), "Expected sessions:list on reconnect");
    const ids = sessionsOnReconnect.map((s) => s.id);
    assert.ok(ids.includes(sessionAId), "Session A must persist after restart");
    assert.ok(ids.includes(sessionBId), "Session B must persist after restart");

    const loadedA = await emitWithAck(client2.socket, "session:load", {
      sessionId: sessionAId,
    });
    assert.equal(loadedA.messages.length, 4, "Session A must have 4 messages in Redis");
    assert.equal(loadedA.messages[0].role, "user");
    assert.equal(loadedA.messages[1].role, "model");

    console.log("6. Continuing Session A after restart using cached Redis memory...");
    const turn3 = await emitWithAck(client2.socket, "chat:send", {
      sessionId: sessionAId,
      message: "Thank you for listening. What helps people cope in the first week?",
      options: { doSample: false },
    });
    assert.equal(
      turn3.meta.historyTurnsUsed,
      4,
      "Turn 3 after restart should load all 4 prior messages from Redis"
    );
    console.log("   Session A Turn 3 reply (post-restart):", turn3.reply);

    console.log("7. Testing session rename & cleanup...");
    const renamed = await emitWithAck(client2.socket, "session:rename", {
      sessionId: sessionAId,
      title: "Coping With Pet Loss",
    });
    assert.equal(renamed.session.title, "Coping With Pet Loss");

    await emitWithAck(client2.socket, "session:delete", { sessionId: sessionAId });
    await emitWithAck(client2.socket, "session:delete", { sessionId: sessionBId });

    const afterDelete = await emitWithAck(client2.socket, "session:list", {});
    assert.ok(!afterDelete.sessions.some((s) => s.id === sessionAId));
    assert.ok(!afterDelete.sessions.some((s) => s.id === sessionBId));

    client2.socket.close();
    console.log("\nALL E2E TESTS PASSED!");
  } finally {
    await stopBackendProcess(backend);
  }
}

run().catch((err) => {
  console.error("E2E TEST FAILED:", err);
  process.exit(1);
});
