import express from 'express';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { analyzeEmotionalPrompt, PRIVACY_NOTE } from './src/utils/empathiaEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const httpServer = createServer(app);

  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'connected',
      service: 'Empathia Socket.io Ephemeral Relay',
      zeroRetention: true,
      privacyNote: PRIVACY_NOTE,
    });
  });

  // Ephemeral Socket.io integration: processes prompts in memory only and never collects or stores user content
  io.on('connection', (socket) => {
    socket.emit('empathia:status', {
      connected: true,
      socketId: socket.id,
      mode: 'Zero-Retention Ephemeral Stream',
      privacyNote: PRIVACY_NOTE,
    });

    socket.on('empathia:typing', (payload) => {
      socket.emit('empathia:listening', {
        active: Boolean(payload?.isTyping),
        timestamp: new Date().toISOString(),
      });
    });

    socket.on('empathia:prompt', (payload) => {
      const promptText = payload?.text || '';
      const sessionId = payload?.sessionId || 'default-session';

      socket.emit('empathia:model_thinking', {
        sessionId,
        status: 'Reflecting with care...',
      });

      const analysis = analyzeEmotionalPrompt(promptText);

      // Stream response back quickly with zero server persistence
      setTimeout(() => {
        socket.emit('empathia:response', {
          sessionId,
          promptText,
          detectedTone: analysis.detectedTone,
          category: analysis.category,
          reliefTechnique: analysis.reliefTechnique,
          reflectionTag: analysis.reflectionTag,
          groundingStep: analysis.groundingStep,
          response: analysis.response,
          timestamp: new Date().toTimeString().slice(0, 5),
        });
      }, 320);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Empathia Socket.io & React JS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
