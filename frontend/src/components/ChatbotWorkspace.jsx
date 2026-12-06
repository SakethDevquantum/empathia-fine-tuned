import React, { useState, useRef, useEffect } from 'react';
import {
  ShieldCheck,
  Trash2,
  Plus,
  Send,
  ArrowLeft,
  Wind,
  Search,
  MessageSquare,
  HeartHandshake,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import {
  PRIVACY_NOTE,
  STARTER_PROMPTS,
  buildSessionTitle,
  filterSessionHistory,
} from '../utils/empathiaEngine.js';

export default function ChatbotWorkspace({
  sessions,
  activeSessionId,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  onClearAllHistory,
  onSendPrompt,
  isModelThinking,
  onBackToLanding,
  onEmitTyping,
  serverError,
}) {
  const [promptInput, setPromptInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [inputError, setInputError] = useState('');
  const [hoveredPromptCard, setHoveredPromptCard] = useState(null);
  const [hoveredMessageId, setHoveredMessageId] = useState(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const streamContainerRef = useRef(null);

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) || sessions[0];

  // Only show sessions that have actual messages in the Recent list (like Gemini)
  const populatedSessions = sessions.filter(
    (s) => Array.isArray(s.messages) && s.messages.length > 0
  );
  const filteredSessions = filterSessionHistory(populatedSessions, searchQuery);

  useEffect(() => {
    if (streamContainerRef.current) {
      streamContainerRef.current.scrollTop =
        streamContainerRef.current.scrollHeight;
    }
  }, [activeSession?.messages?.length, isModelThinking]);

  const handleInputChange = (e) => {
    const val = e.target.value;
    setPromptInput(val);
    if (inputError && val.trim()) {
      setInputError('');
    }
    if (onEmitTyping) {
      onEmitTyping(val.length > 0);
    }
  };

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    const cleaned = promptInput.trim();
    if (!cleaned) {
      setInputError('Please share how you are feeling or select a starter prompt.');
      return;
    }
    setInputError('');
    onSendPrompt(cleaned);
    setPromptInput('');
    if (onEmitTyping) {
      onEmitTyping(false);
    }
  };

  const handleStarterSelect = (starterText) => {
    setPromptInput(starterText);
    setInputError('');
  };

  const handleQuickSendStarter = (starterText) => {
    setInputError('');
    onSendPrompt(starterText);
  };

  return (
    <div className="h-screen overflow-hidden bg-[#0B1114] text-[#F1F5F4] flex">
      {/* LEFT SIDEBAR: Gemini-style Clean Conversation History Sidebar */}
      <aside
        aria-label="Conversation History Sidebar"
        className={`${
          sidebarOpen ? 'w-72 lg:w-80 border-r' : 'w-0 overflow-hidden border-r-0'
        } shrink-0 bg-[#121C21] border-slate-800/80 flex flex-col justify-between transition-all duration-200`}
      >
        <div className="p-4 space-y-4 flex-1 flex flex-col min-h-0">
          {/* Top Sidebar Action: New Chat Button */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onNewSession}
              className="flex-1 inline-flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-[#062019] bg-[#10B981] hover:bg-[#34D399] rounded-xl transition-all duration-150 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>New chat</span>
            </button>

            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Collapse history sidebar"
              title="Collapse sidebar"
              className="p-2.5 text-[#94A3B8] hover:text-[#F1F5F4] hover:bg-[#18252C] rounded-xl transition-colors cursor-pointer shrink-0"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>

          {/* Search History Input */}
          <div className="relative">
            <label htmlFor="history-search" className="sr-only">
              Search conversation history
            </label>
            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="history-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search recent chats..."
              className="w-full pl-8 pr-3 py-2 text-xs bg-[#0B1114] border border-slate-800 rounded-lg text-[#F1F5F4] placeholder-[#94A3B8] focus:outline-none focus:border-[#10B981]"
            />
          </div>

          {/* Section Label */}
          <div className="flex items-center justify-between px-1 pt-1">
            <span className="text-xs font-medium text-[#94A3B8]">Recent</span>
            <span className="text-xs font-mono text-[#94A3B8] tabular-nums">
              {populatedSessions.length}
            </span>
          </div>

          {/* Clean Scrollable Conversation History List */}
          <div
            className="flex-1 overflow-y-auto space-y-1.5 pr-1"
            data-testid="history-session-list"
          >
            {filteredSessions.length === 0 ? (
              <div className="p-4 text-center space-y-2">
                <p className="text-xs text-[#94A3B8]">
                  {searchQuery
                    ? `No chats match "${searchQuery}".`
                    : 'No recent chats yet.'}
                </p>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-xs text-[#10B981] hover:underline cursor-pointer"
                  >
                    Clear filter
                  </button>
                )}
              </div>
            ) : (
              filteredSessions.map((session) => {
                const isActive = session.id === activeSession?.id;
                return (
                  <div
                    key={session.id}
                    className={`group relative flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 transition-all duration-150 ${
                      isActive
                        ? 'bg-[#18252C] text-[#F1F5F4] border border-emerald-800/60'
                        : 'text-[#94A3B8] hover:bg-[#18252C]/60 hover:text-[#F1F5F4] border border-transparent'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectSession(session.id)}
                      className="flex items-center gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <MessageSquare
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-[#10B981]' : 'text-[#94A3B8]'
                        }`}
                      />
                      <div className="truncate flex-1">
                        <div className="text-sm font-medium truncate">
                          {buildSessionTitle(session.title)}
                        </div>
                        <div className="text-[11px] text-[#94A3B8] truncate">
                          {session.category}
                        </div>
                      </div>
                    </button>

                    {/* On-Hover / Active Delete Single Chat Button */}
                    <button
                      type="button"
                      onClick={() => onDeleteSession(session.id)}
                      aria-label={`Delete conversation ${session.title}`}
                      title="Delete chat"
                      className="opacity-80 group-hover:opacity-100 p-1.5 text-[#94A3B8] hover:text-amber-400 hover:bg-[#0B1114] rounded-lg transition-all cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Bottom Sidebar Footer: Clear All History & Back to Get Started */}
        <div className="p-4 border-t border-slate-800/80 space-y-2.5 bg-[#0F171C]">
          {!confirmClearAll ? (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="w-full py-2 px-3 text-xs font-medium text-[#94A3B8] hover:text-amber-300 hover:bg-[#18252C] rounded-lg flex items-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete all history</span>
            </button>
          ) : (
            <div className="p-3 bg-[#0B1114] border border-amber-700/80 rounded-xl space-y-2">
              <p className="text-xs text-amber-200">
                Clear all conversation history?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearAllHistory();
                    setConfirmClearAll(false);
                  }}
                  className="flex-1 py-1.5 px-2.5 text-xs font-semibold text-[#0B1114] bg-[#F59E0B] hover:bg-amber-400 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                >
                  Confirm Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="py-1.5 px-2.5 text-xs text-[#94A3B8] hover:text-[#F1F5F4] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onBackToLanding}
            className="w-full py-2 px-3 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F4] hover:bg-[#18252C] rounded-lg flex items-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Get Started</span>
          </button>
        </div>
      </aside>

      {/* RIGHT MAIN PAGE: Clean Gemini-Style Chat Canvas */}
      <div className="flex-1 flex flex-col min-w-0 h-full bg-[#0B1114]">
        {/* Minimal Top Header */}
        <header className="flex items-center justify-between gap-4 px-6 py-3.5 border-b border-slate-800/70 bg-[#0B1114]/90 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-3">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open history sidebar"
                className="p-2 text-[#94A3B8] hover:text-[#F1F5F4] hover:bg-[#121C21] rounded-lg transition-colors cursor-pointer"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}
            <span className="text-lg font-bold font-display text-[#F1F5F4] tracking-tight whitespace-nowrap">
              Empathia
            </span>
          </div>
        </header>

        {/* Scrollable Central Conversation Stream (Gemini Style) */}
        <main
          ref={streamContainerRef}
          aria-label="Prompt and Response Conversation Stream"
          data-testid="prompt-response-stream"
          className="flex-1 overflow-y-auto px-4 sm:px-8 py-8"
        >
          <div className="max-w-3xl mx-auto space-y-8">
            {!activeSession || activeSession.messages.length === 0 ? (
              /* Gemini-style Empty Chat Welcome View with On-Hover Floating Starter Cards */
              <div className="py-10 space-y-8">
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-2 text-xs font-mono text-[#10B981]">
                    <HeartHandshake className="w-4 h-4" />
                    <span>EMPATHIA COMPANION</span>
                  </div>
                  <h1 className="text-3xl sm:text-4xl font-bold font-display text-[#F1F5F4] tracking-tight">
                    Hello, friend. What is weighing on your mind today?
                  </h1>
                  <p className="text-sm sm:text-base text-[#94A3B8] max-w-2xl">
                    {PRIVACY_NOTE}. Choose a feeling card below or type freely in the prompt box at the bottom.
                  </p>
                </div>

                {/* Floating On-Hover Starter Prompt Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {STARTER_PROMPTS.map((item) => {
                    const isHovered = hoveredPromptCard === item.id;
                    return (
                      <div
                        key={item.id}
                        onMouseEnter={() => setHoveredPromptCard(item.id)}
                        onMouseLeave={() => setHoveredPromptCard(null)}
                        onClick={() => handleQuickSendStarter(item.prompt)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            handleQuickSendStarter(item.prompt);
                          }
                        }}
                        className="group relative bg-[#121C21] border border-slate-800/90 hover:border-[#10B981] rounded-2xl p-5 transition-all duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/40 cursor-pointer flex flex-col justify-between"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs font-mono text-[#10B981]">
                            <span>{item.category}</span>
                            <span className="opacity-75 group-hover:opacity-100">
                              Click to talk →
                            </span>
                          </div>
                          <h2 className="text-base font-semibold font-display text-[#F1F5F4]">
                            {item.label}
                          </h2>
                          <p className="text-xs text-[#94A3B8] leading-relaxed">
                            "{item.prompt}"
                          </p>
                        </div>

                        {/* Floating On-Hover Detail Bar */}
                        <div
                          className={`mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[11px] font-mono transition-opacity duration-150 ${
                            isHovered ? 'opacity-100 text-amber-300' : 'opacity-70 text-[#94A3B8]'
                          }`}
                        >
                          <span className="truncate">{item.hoverInsight}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* Gemini-style Conversation Thread: User Prompts on right, Model Responses with spacious layout */
              <div className="space-y-8 pb-4">
                {activeSession.messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  const isHovered = hoveredMessageId === msg.id;

                  if (isUser) {
                    return (
                      <div
                        key={msg.id}
                        onMouseEnter={() => setHoveredMessageId(msg.id)}
                        onMouseLeave={() => setHoveredMessageId(null)}
                        className="flex flex-col items-end group"
                      >
                        <div className="max-w-xl bg-[#18252C] border border-slate-700/80 rounded-2xl rounded-tr-sm px-5 py-3.5 text-sm sm:text-base text-[#F1F5F4] leading-relaxed transition-transform duration-150 group-hover:-translate-y-0.5">
                          {msg.text}
                        </div>
                        {/* Floating On-Hover User Prompt Tag */}
                        <div
                          className={`mt-1.5 flex items-center gap-2 text-xs font-mono text-[#94A3B8] transition-opacity duration-150 ${
                            isHovered ? 'opacity-100' : 'opacity-65'
                          }`}
                        >
                          <span className="text-[#F59E0B]">
                            Tone: {msg.detectedTone || 'Shared Prompt'}
                          </span>
                          <span>·</span>
                          <span className="tabular-nums">{msg.timestamp}</span>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      onMouseEnter={() => setHoveredMessageId(msg.id)}
                      onMouseLeave={() => setHoveredMessageId(null)}
                      data-testid="model-response-space"
                      className="flex items-start gap-4 group"
                    >
                      <div className="w-8 h-8 rounded-full bg-[#10B981]/15 border border-[#10B981]/50 flex items-center justify-center shrink-0 mt-0.5">
                        <HeartHandshake className="w-4 h-4 text-[#10B981]" />
                      </div>

                      <div className="flex-1 space-y-3 min-w-0">
                        <div className="flex items-center gap-2 text-xs font-mono text-[#10B981]">
                          <span className="font-semibold">Empathia</span>
                          <span className="text-[#94A3B8]">·</span>
                          <span className="text-[#94A3B8] tabular-nums">
                            {msg.timestamp}
                          </span>
                        </div>

                        <p className="text-sm sm:text-base text-[#F1F5F4] leading-relaxed">
                          {msg.text}
                        </p>

                        {/* Floating On-Hover Grounding & Relief Card */}
                        {msg.groundingStep && (
                          <div
                            className={`bg-[#121C21] border rounded-xl p-3.5 transition-all duration-150 ${
                              isHovered
                                ? 'border-[#10B981]/80 -translate-y-0.5 shadow-lg shadow-black/40'
                                : 'border-slate-800/90'
                            }`}
                          >
                            <div className="flex items-center gap-2 text-xs font-mono text-[#10B981] mb-1">
                              <Wind className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                Grounding Step · {msg.reflectionTag || 'Calm Relief'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-300">
                              {msg.groundingStep}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {isModelThinking && (
                  <div className="flex items-start gap-4 animate-pulse">
                    <div className="w-8 h-8 rounded-full bg-[#10B981]/20 border border-[#10B981] flex items-center justify-center shrink-0">
                      <HeartHandshake className="w-4 h-4 text-[#10B981]" />
                    </div>
                    <div className="space-y-1.5 pt-1">
                      <div className="text-xs font-mono text-[#10B981]">
                        Empathia is reflecting...
                      </div>
                      <p className="text-sm text-[#94A3B8]">
                        Listening carefully to what you shared.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </main>

        {/* Bottom Docked Gemini-Style Prompt Composer */}
        <footer
          aria-label="Prompt Typing Area"
          data-testid="prompt-typing-space"
          className="px-4 sm:px-8 pb-5 pt-2 bg-[#0B1114] shrink-0"
        >
          <div className="max-w-3xl mx-auto space-y-2.5">
            <form
              onSubmit={handleSubmit}
              className="bg-[#121C21] border border-slate-700/90 focus-within:border-[#10B981] rounded-2xl p-3 transition-colors shadow-lg shadow-black/40"
            >
              <label htmlFor="empathia-prompt-input" className="sr-only">
                Prompt Typing Space
              </label>
              <textarea
                id="empathia-prompt-input"
                rows={2}
                value={promptInput}
                onChange={handleInputChange}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit(e);
                  }
                }}
                placeholder="Share what is on your heart with Empathia..."
                className="w-full px-2 py-1 text-sm sm:text-base bg-transparent text-[#F1F5F4] placeholder-[#94A3B8] focus:outline-none resize-none leading-relaxed"
              />

              <div className="flex items-center justify-end pt-2 border-t border-slate-800/80">
                <button
                  type="submit"
                  disabled={isModelThinking}
                  aria-label="Send Prompt to Empathia"
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-[#062019] bg-[#10B981] hover:bg-[#34D399] disabled:opacity-50 rounded-xl transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Send</span>
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>

            {(inputError || serverError) && (
              <p role="alert" className="text-xs text-amber-400 text-center">
                {inputError || serverError}
              </p>
            )}

            {/* Always-Visible Privacy Note directly beneath the Gemini-style prompt box */}
            <p className="text-center text-xs text-emerald-300/90 font-medium flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
              <span>{PRIVACY_NOTE}</span>
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
