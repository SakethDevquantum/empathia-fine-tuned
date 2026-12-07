# Empathia Chatbot Backend

Node.js + Express + Socket.IO + Redis chatbot backend powered by the fine-tuned `TinyLlama-1.1B` Empathia LoRA model (`empathia_fine_tuned`).

## Architecture

- **`inference_server.py`** (`http://127.0.0.1:8000`): Python FastAPI service that loads the local fine-tuned model once onto GPU/CPU using `empathia_model.py`, accepts conversation history + prompt, and generates context-aware responses.
- **`backend/`** (`http://127.0.0.1:5000`): JavaScript (Node.js ESM + Express + Socket.IO) backend that manages multiple chat sessions, caches all sessions and messages in **Redis** (with no database and no TTL expiration), feeds recent turns as memory to the inference server, and streams events to your React client.
- **`frontend/`** (`http://localhost:3000`): React + Vite + Tailwind CSS client communicating with the Node.js backend via `socket.io-client` and Vite's dev proxy.
- **Redis (`127.0.0.1:6379`)**: Persistent cache (`appendonly yes`) storing all chat sessions and message histories so chats remain available after restarting the application.

## Tech Stack & Libraries

| Layer | Tools & Libraries | Purpose |
| --- | --- | --- |
| **Base Model & Fine-Tuning** | `TinyLlama/TinyLlama-1.1B-Chat-v1.0`, `PyTorch`, `transformers`, `peft` (LoRA), `datasets`, `accelerate`, `huggingface-hub`, `safetensors`, Google Colab (T4 GPU) | Parameter-efficient LoRA fine-tuning, native `<\|system\|>/<\|user\|>/<\|assistant\|>` chat formatting, assistant-only loss masking, and merged weight export |
| **Python Inference Server** | `Python 3.11`, `FastAPI`, `Uvicorn`, `Pydantic`, `PyTorch` (CUDA `bfloat16`/`float16`), `transformers`, `safetensors` | Preloads merged weights once in VRAM, enables KV caching (`use_cache=True`), token-budgets conversation history, and serves `/health` and `/generate` |
| **Application Backend** | `Node.js` (ESM), `Express`, `Socket.IO`, `ioredis`, `cors`, `dotenv` | Real-time WebSocket chat events, REST session endpoints, prompt metadata classification, and Redis cache orchestration |
| **Cache & Persistence** | `Redis 7` (Docker `redis:7-alpine` or WSL2 Ubuntu) | Stores session index (`ZSET`), metadata (`HASH`), and message lists (`LIST`) with AOF/RDB persistence across restarts |
| **Frontend Client** | `React 19`, `Vite`, `Tailwind CSS`, `socket.io-client`, `lucide-react`, `motion` | Landing page, guided 4-7-8 breathing UI, multi-session sidebar, and live chat workspace |

## Prerequisites & Running Locally

### 1. Start Persistent Redis
Using Docker Desktop:
```bash
docker compose up -d
```
Or using WSL Ubuntu (`redis-server` v7+, keep this terminal open so WSL2 stays running; if Ubuntu's built-in service already occupies `6379`, use `--port 6380` and set `REDIS_URL=redis://127.0.0.1:6380` in `backend/.env`):
```powershell
wsl -d Ubuntu -- bash -c "mkdir -p ~/.empathia-redis && redis-server --bind 0.0.0.0 --protected-mode no --port 6380 --appendonly yes --save 60 1 --dir ~/.empathia-redis"
```

### 2. Start Python Inference Server
```powershell
python inference_server.py
```
Wait until `/health` reports `"model_loaded": true`.

### 3. Start Node.js + Express + Socket.IO Backend
```powershell
cd backend
npm install
npm start
```

### 4. Start React Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000` in your browser.

### 5. Run End-to-End Test Suite
With Redis and `inference_server.py` running:
```powershell
cd backend
node test_e2e.mjs
```

---

## React (`socket.io-client`) Integration Reference

Connect from React to `http://localhost:5000`:

```js
import { io } from "socket.io-client";
const socket = io("http://localhost:5000");
```

### Socket.IO Events

| Direction | Event | Payload | Purpose |
| --- | --- | --- | --- |
| Server -> Client | `sessions:list` | `{ sessions }` | Sent automatically on connect and whenever sessions change |
| Client -> Server | `session:list` | `{}` (+ ack) | Fetch all cached chat sessions |
| Client -> Server | `session:create` | `{ title? }` (+ ack) | Create a new chat session in Redis |
| Client -> Server | `session:load` | `{ sessionId }` (+ ack) | Load full message history from Redis |
| Client -> Server | `session:rename` | `{ sessionId, title }` (+ ack) | Rename a session |
| Client -> Server | `session:delete` | `{ sessionId }` (+ ack) | Delete a session from Redis |
| Client -> Server | `chat:send` | `{ sessionId?, message, options? }` (+ ack) | Send prompt, recall history from Redis, generate & store reply |
| Server -> Client | `chat:user_message` | `{ sessionId, message }` | Emitted when the user message is saved |
| Server -> Client | `chat:typing` | `{ sessionId, isTyping }` | Typing indicator while Python generates reply |
| Server -> Client | `chat:message` | `{ sessionId, userMessage, assistantMessage, meta }` | Emitted with saved user + assistant turns |
| Server -> Client | `chat:error` | `{ sessionId, message }` | Emitted if inference or validation fails |

### REST Endpoints
- `GET /health` — Checks Redis `PING` and Python inference readiness
- `GET /api/sessions` — List all cached sessions
- `POST /api/sessions` — Create a session (`{ title }`)
- `GET /api/sessions/:id` — Get session metadata and messages
- `PATCH /api/sessions/:id` — Rename session (`{ title }`)
- `DELETE /api/sessions/:id` — Delete session
- `POST /api/sessions/:id/messages` — Send a message via HTTP (`{ message, options }`)
