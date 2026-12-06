/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import GetStartedPage from './components/GetStartedPage.jsx';
import ChatbotWorkspace from './components/ChatbotWorkspace.jsx';
import { createNewSession } from './utils/empathiaEngine.js';

function createDraftSession() {
  return { ...createNewSession('New chat'), isDraft: true };
}

export default function App() {
  const [currentView, setCurrentView] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1' || params.get('view') === 'chat') {
        return 'chat';
      }
    }
    return 'landing';
  });

  const [sessions, setSessions] = useState(() => [createDraftSession()]);
  const [activeSessionId, setActiveSessionId] = useState(() => null);
  const [isModelThinking, setIsModelThinking] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [serverError, setServerError] = useState('');
  const [socketEndpoint, setSocketEndpoint] = useState(() => {
    if (import.meta.env.VITE_BACKEND_URL) {
      return import.meta.env.VITE_BACKEND_URL;
    }
    if (typeof window !== 'undefined') {
      return window.location.origin;
    }
    return 'http://127.0.0.1:5000';
  });

  const socketRef = useRef(null);
  const activeSessionIdRef = useRef(activeSessionId);
  const sessionsRef = useRef(sessions);

  useEffect(() => {
    activeSessionIdRef.current = activeSessionId;
  }, [activeSessionId]);

  useEffect(() => {
    sessionsRef.current = sessions;
  }, [sessions]);

  // Connect to Node.js + Express + Socket.IO + Redis backend
  useEffect(() => {
    const socket = io(socketEndpoint, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      timeout: 10000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setSocketConnected(true);
      setServerError('');
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
    });

    socket.on('connect_error', (err) => {
      setSocketConnected(false);
      setServerError(
        `Unable to reach Empathia backend (${err?.message || 'connection error'}).`
      );
    });

    socket.on('sessions:list', ({ sessions: redisSessions } = {}) => {
      if (!Array.isArray(redisSessions)) return;

      setSessions((prevSessions) => {
        const currentActive = prevSessions.find(
          (s) => s.id === activeSessionIdRef.current
        );
        const keepEmptyDraft =
          currentActive && currentActive.isDraft && currentActive.messages.length === 0;

        if (redisSessions.length === 0) {
          const fallback = keepEmptyDraft ? currentActive : createDraftSession();
          setActiveSessionId(fallback.id);
          return [fallback];
        }

        if (keepEmptyDraft) {
          return [currentActive, ...redisSessions];
        }

        const stillExists = redisSessions.some(
          (s) => s.id === activeSessionIdRef.current
        );
        if (!stillExists) {
          setActiveSessionId(redisSessions[0].id);
        }
        return redisSessions;
      });
    });

    socket.on('session:history', ({ session, messages } = {}) => {
      if (!session?.id) return;
      setSessions((prev) =>
        prev.map((s) =>
          s.id === session.id
            ? { ...session, messages: Array.isArray(messages) ? messages : [] }
            : s
        )
      );
    });

    socket.on('chat:typing', ({ sessionId, isTyping } = {}) => {
      if (!sessionId || sessionId === activeSessionIdRef.current) {
        setIsModelThinking(Boolean(isTyping));
      }
    });

    socket.on('chat:error', ({ message } = {}) => {
      setIsModelThinking(false);
      if (message) {
        setServerError(message);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [socketEndpoint]);

  const sendPromptToBackend = (promptText, targetSessionId) => {
    const cleaned = String(promptText || '').trim();
    if (!cleaned) return;

    if (!socketRef.current || !socketRef.current.connected) {
      setServerError('Backend is not connected yet. Please ensure the Node server is running.');
      return;
    }

    setServerError('');
    setIsModelThinking(true);

    const activeObj = sessionsRef.current.find((s) => s.id === targetSessionId);
    const isDraft = !activeObj || activeObj.isDraft;
    const optimisticTime = new Date().toTimeString().slice(0, 5);
    const optimisticMsg = {
      id: `temp-u-${Date.now()}`,
      role: 'user',
      text: cleaned,
      timestamp: optimisticTime,
      detectedTone: 'Analyzing...',
    };

    if (activeObj) {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetSessionId
            ? { ...s, messages: [...s.messages, optimisticMsg] }
            : s
        )
      );
    }

    socketRef.current.emit(
      'chat:send',
      {
        sessionId: isDraft ? undefined : targetSessionId,
        message: cleaned,
      },
      (ack) => {
        setIsModelThinking(false);
        if (!ack?.ok) {
          setServerError(ack?.error || 'Failed to generate response.');
          return;
        }

        const savedSession = {
          ...ack.session,
          messages: [
            ...(activeObj && !isDraft ? activeObj.messages : []),
            ack.userMessage,
            ack.assistantMessage,
          ],
        };

        setActiveSessionId(ack.sessionId);
        setSessions((prev) => {
          const withoutDraftOrDuplicate = prev.filter(
            (s) => s.id !== targetSessionId && s.id !== ack.sessionId
          );
          return [savedSession, ...withoutDraftOrDuplicate];
        });
      }
    );
  };

  const handleSendPrompt = (promptText) => {
    const targetId = activeSessionIdRef.current || sessionsRef.current[0]?.id;
    sendPromptToBackend(promptText, targetId);
  };

  const handleSelectSession = (id) => {
    setActiveSessionId(id);
    setServerError('');
    const selected = sessionsRef.current.find((s) => s.id === id);
    if (selected && !selected.isDraft && socketRef.current?.connected) {
      socketRef.current.emit('session:load', { sessionId: id });
    }
  };

  const handleNewSession = () => {
    setServerError('');
    const existingEmptyDraft = sessionsRef.current.find(
      (s) => s.isDraft && s.messages.length === 0
    );
    if (existingEmptyDraft) {
      setActiveSessionId(existingEmptyDraft.id);
      return;
    }
    const fresh = createDraftSession();
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
  };

  const handleDeleteSession = (sessionIdToDelete) => {
    const target = sessionsRef.current.find((s) => s.id === sessionIdToDelete);
    if (target && !target.isDraft && socketRef.current?.connected) {
      socketRef.current.emit('session:delete', { sessionId: sessionIdToDelete });
    }

    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== sessionIdToDelete);
      if (remaining.length === 0) {
        const fallback = createDraftSession();
        setActiveSessionId(fallback.id);
        return [fallback];
      }
      if (activeSessionIdRef.current === sessionIdToDelete) {
        setActiveSessionId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleClearAllHistory = () => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('session:clear_all', {});
    }
    const fresh = createDraftSession();
    setSessions([fresh]);
    setActiveSessionId(fresh.id);
  };

  const handleStartWithPrompt = (starterPromptText) => {
    const fresh = createDraftSession();
    setSessions((prev) => [fresh, ...prev.filter((s) => !s.isDraft)]);
    setActiveSessionId(fresh.id);
    setCurrentView('chat');
    setTimeout(() => {
      sendPromptToBackend(starterPromptText, fresh.id);
    }, 0);
  };

  const handleEmitTyping = (isTyping) => {
    if (socketRef.current && socketRef.current.connected) {
      socketRef.current.emit('empathia:typing', { isTyping });
    }
  };

  if (currentView === 'landing') {
    return (
      <GetStartedPage
        onEnterChat={() => setCurrentView('chat')}
        onStartWithPrompt={handleStartWithPrompt}
      />
    );
  }

  return (
    <ChatbotWorkspace
      sessions={sessions}
      activeSessionId={activeSessionId || sessions[0]?.id}
      onSelectSession={handleSelectSession}
      onNewSession={handleNewSession}
      onDeleteSession={handleDeleteSession}
      onClearAllHistory={handleClearAllHistory}
      onSendPrompt={handleSendPrompt}
      isModelThinking={isModelThinking}
      onBackToLanding={() => setCurrentView('landing')}
      socketConnected={socketConnected}
      socketEndpoint={socketEndpoint}
      onUpdateSocketEndpoint={(newUrl) => setSocketEndpoint(newUrl)}
      onEmitTyping={handleEmitTyping}
      serverError={serverError}
    />
  );
}
