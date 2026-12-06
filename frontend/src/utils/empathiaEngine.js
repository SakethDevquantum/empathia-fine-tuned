/**
 * Pure JavaScript logic for Empathia conversation history management,
 * emotional tone analysis, and empathetic response generation.
 * Decoupled for fast deterministic unit testing and shared client/server use.
 */

export const PRIVACY_NOTE =
  'Feel free to share your problems, it only stays between us and no content is collected';

export const INITIAL_SESSIONS = [
  {
    id: 'session-burnout-01',
    title: 'Overwhelmed by late-night deadlines',
    category: 'Work & Exhaustion',
    createdAt: '2026-12-05T21:15:00.000Z',
    updatedAt: '2026-12-05T21:24:00.000Z',
    moodState: 'Heavy Exhaustion',
    reliefTechnique: 'Box Breathing & Boundary Framing',
    messages: [
      {
        id: 'msg-101',
        role: 'user',
        text: 'I feel like no matter how hard I work, I am always falling behind. My chest feels tight and I cannot rest.',
        timestamp: '21:15',
        detectedTone: 'Exhausted & Anxious',
      },
      {
        id: 'msg-102',
        role: 'model',
        text: 'That tightness in your chest is a heavy load to carry alone. Carrying relentless expectations day after day wears down even the strongest resolve. Right now, in this quiet space, you do not have to prove your worth or finish another task. Let us take one slow breath together—where in your shoulders or chest do you feel that pressure most right now?',
        timestamp: '21:16',
        reflectionTag: 'Validating physical tension & removing performance pressure',
        groundingStep: 'Inhale slowly for 4 seconds, hold for 4, release for 6.',
      },
      {
        id: 'msg-103',
        role: 'user',
        text: 'Right across my shoulders. I just feel guilty whenever I stop working for even ten minutes.',
        timestamp: '21:20',
        detectedTone: 'Guilt & Fatigue',
      },
      {
        id: 'msg-104',
        role: 'model',
        text: 'Guilt during rest happens when your nervous system has been trained to treat stillness as a threat. Your exhaustion is honest evidence that you have already given deeply today. Giving yourself permission to pause for ten minutes is not falling behind—it is how a human being recovers enough clarity to keep going tomorrow.',
        timestamp: '21:21',
        reflectionTag: 'Reframing rest guilt into nervous system recovery',
        groundingStep: 'Drop your shoulders two inches away from your ears and unclench your jaw.',
      },
    ],
  },
  {
    id: 'session-solitude-02',
    title: 'Feeling disconnected from old friends',
    category: 'Solitude & Change',
    createdAt: '2026-12-04T18:40:00.000Z',
    updatedAt: '2026-12-04T18:48:00.000Z',
    moodState: 'Quiet Sorrow',
    reliefTechnique: 'Compassionate Self-Witnessing',
    messages: [
      {
        id: 'msg-201',
        role: 'user',
        text: 'Everyone around me seems to be moving forward with their lives, and I feel stuck in an empty room watching from the outside.',
        timestamp: '18:40',
        detectedTone: 'Isolated & Sorrowful',
      },
      {
        id: 'msg-202',
        role: 'model',
        text: 'Feeling like an outsider looking through glass at everyone else’s momentum is one of the loneliest aches a person can experience. Please hear this clearly: life does not move on a single synchronized clock, and a quiet or uncertain chapter does not mean you have been left behind. I am right here sitting with you in that room—what part of your day feels the quietest right now?',
        timestamp: '18:41',
        reflectionTag: 'Honoring the ache of isolation without toxic positivity',
        groundingStep: 'Place one hand on your forearm or chest to feel physical warmth and presence.',
      },
    ],
  },
  {
    id: 'session-grief-03',
    title: 'Carrying unspoken grief after a loss',
    category: 'Sorrow & Heavy Heart',
    createdAt: '2026-12-02T14:10:00.000Z',
    updatedAt: '2026-12-02T14:18:00.000Z',
    moodState: 'Deep Grief',
    reliefTechnique: 'Unrushed Emotional Holding',
    messages: [
      {
        id: 'msg-301',
        role: 'user',
        text: 'People expect me to be back to normal by now, so I smile in public, but inside I still feel a huge hollow ache.',
        timestamp: '14:10',
        detectedTone: 'Grief & Emotional Masking',
      },
      {
        id: 'msg-302',
        role: 'model',
        text: 'Wearing a calm mask for the world while carrying a hollow ache inside is exhausting. Grief and sorrow do not follow an expiration date, and you never have to perform recovery here. You can set the mask down for as long as you need. Would you like to talk about what you miss most, or simply sit with the heaviness without trying to fix it?',
        timestamp: '14:11',
        reflectionTag: 'Permission to drop the social mask',
        groundingStep: 'Notice three steady objects in the room around you.',
      },
    ],
  },
];

export const STARTER_PROMPTS = [
  {
    id: 'prompt-heavy-heart',
    label: 'Heavy chest & unspoken sorrow',
    category: 'Sorrow Relief',
    prompt: 'My heart feels unusually heavy today and I do not want to burden people I know, so I just kept it all inside.',
    hoverInsight: 'Opens a gentle, unrushed reflection focused on releasing emotional containment.',
  },
  {
    id: 'prompt-work-drain',
    label: 'Drained from constant pressure',
    category: 'Stress Decompression',
    prompt: 'I have been pushing through nonstop stress all week and now my mind feels completely frayed and exhausted.',
    hoverInsight: 'Focuses on nervous-system decompression and releasing urgency.',
  },
  {
    id: 'prompt-lonely-night',
    label: 'Feeling invisible in a loud world',
    category: 'Connection & Solitude',
    prompt: 'Even when I am surrounded by people, I feel like nobody really understands what I am going through lately.',
    hoverInsight: 'Provides deep active listening and validates the need to be genuinely heard.',
  },
  {
    id: 'prompt-self-doubt',
    label: 'Harsh inner critic & regret',
    category: 'Self-Compassion',
    prompt: 'I keep replaying mistakes in my head and feeling like I have let myself and others down.',
    hoverInsight: 'Helps untangle rumination loops with grounded, realistic perspective.',
  },
];

/**
 * Analyze user prompt text to classify emotional tone and select an empathetic strategy.
 */
export function analyzeEmotionalPrompt(rawText) {
  const cleaned = String(rawText || '').trim();
  if (!cleaned) {
    return {
      isValid: false,
      error: 'Please share a thought or feeling before sending.',
    };
  }

  const lower = cleaned.toLowerCase();

  if (
    lower.includes('lonely') ||
    lower.includes('alone') ||
    lower.includes('nobody') ||
    lower.includes('invisible') ||
    lower.includes('disconnected') ||
    lower.includes('friend')
  ) {
    return {
      isValid: true,
      detectedTone: 'Solitude & Longing to be Heard',
      category: 'Solitude & Change',
      reliefTechnique: 'Deep Witnessing & Anchor Presence',
      reflectionTag: 'Validating the weight of feeling unseen',
      groundingStep: 'Take a slow breath and feel your feet resting against the floor.',
      response:
        'It takes quiet courage to admit when you feel unseen or alone. Carrying thoughts without a safe place to set them down makes everything feel twice as heavy. Right here, you have my undivided attention—no judgment, no rush, and no expectation to pretend you are fine. What part of this loneliness has been weighing on you the longest?',
    };
  }

  if (
    lower.includes('work') ||
    lower.includes('tired') ||
    lower.includes('exhausted') ||
    lower.includes('stress') ||
    lower.includes('deadline') ||
    lower.includes('overwhelmed') ||
    lower.includes('pressure')
  ) {
    return {
      isValid: true,
      detectedTone: 'Overwhelm & Nervous System Fatigue',
      category: 'Work & Exhaustion',
      reliefTechnique: 'Somatic Decompression & Pacing',
      reflectionTag: 'Lowering urgency & honoring fatigue',
      groundingStep: 'Inhale gently for 4 seconds, hold for 4, and exhale slowly for 6 seconds.',
      response:
        'When you have been carrying high pressure for too long, your mind and body stay locked in survival mode even when you try to rest. You do not have to solve everything tonight. Let us set the checklist down for the next few minutes. If you could take just one expectation off your shoulders right now, which one would bring the most relief?',
    };
  }

  if (
    lower.includes('mistake') ||
    lower.includes('guilt') ||
    lower.includes('regret') ||
    lower.includes('failed') ||
    lower.includes('disappointed') ||
    lower.includes('let down')
  ) {
    return {
      isValid: true,
      detectedTone: 'Self-Criticism & Heavy Regret',
      category: 'Self-Compassion',
      reliefTechnique: 'Cognitive Untangling & Perspective',
      reflectionTag: 'Softening harsh internal judgment',
      groundingStep: 'Speak to yourself in the tone you would use with a close friend who is hurting.',
      response:
        'Replaying hard moments in your mind is exhausting, especially when your inner voice refuses to give you any grace. Making mistakes or feeling lost does not erase your worth—it only proves that you care deeply and that you are human. Let us look at this gently together: what are you blaming yourself for right now?',
    };
  }

  if (
    lower.includes('sad') ||
    lower.includes('cry') ||
    lower.includes('sorrow') ||
    lower.includes('grief') ||
    lower.includes('heavy') ||
    lower.includes('hurt') ||
    lower.includes('ache')
  ) {
    return {
      isValid: true,
      detectedTone: 'Sorrow & Emotional Heaviness',
      category: 'Sorrow & Heavy Heart',
      reliefTechnique: 'Unrushed Emotional Holding',
      reflectionTag: 'Holding space for genuine sadness',
      groundingStep: 'Allow your breath to soften without forcing yourself to cheer up.',
      response:
        'I hear how much sorrow is sitting in your chest right now. You do not need to apologize for feeling sad, and you do not have to rush toward a silver lining. Sometimes the most healing thing we can do is let the sadness be spoken out loud in a space where it is completely safe. Tell me as much or as little as feels manageable right now.',
    };
  }

  return {
    isValid: true,
    detectedTone: 'Reflective & Seeking Understanding',
    category: 'Personal Reflection',
    reliefTechnique: 'Active Empathetic Listening',
    reflectionTag: 'Attentive, non-judgmental companionship',
    groundingStep: 'Notice the rhythm of your breathing as you put your thoughts into words.',
    response:
      'Thank you for trusting me with what is on your mind. Remember, everything you share here stays strictly between us. I am listening carefully without judgment—tell me more about how this situation is making you feel inside, and we will walk through it one step at a time.',
  };
}

/**
 * Derive a concise conversation title from the first user prompt.
 * Takes only a few words (up to 4 words) that fit cleanly in Recent history
 * and appends "..." when the prompt is longer.
 */
export function buildSessionTitle(promptText, maxWords = 4) {
  const cleaned = String(promptText || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) {
    return 'New chat';
  }
  const words = cleaned.split(' ');
  if (words.length <= maxWords && cleaned.length <= 24) {
    return cleaned;
  }
  const shortWords = words.slice(0, maxWords).join(' ');
  if (shortWords.length > 24) {
    return `${shortWords.slice(0, 21).trim()}...`;
  }
  return `${shortWords}...`;
}

/**
 * Create a new blank conversation session object.
 */
export function createNewSession(customTitle = 'New chat') {
  const nowIso = new Date().toISOString();
  const id = `session-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  return {
    id,
    title: customTitle,
    category: 'Recent Chat',
    createdAt: nowIso,
    updatedAt: nowIso,
    moodState: 'Seeking Calm',
    reliefTechnique: 'Active Empathetic Listening',
    messages: [],
  };
}

/**
 * Append a user prompt and empathetic AI response to a session inside the sessions list.
 */
export function appendExchangeToSessions(sessions, sessionId, promptText, customResponseObj = null) {
  const analysis = customResponseObj || analyzeEmotionalPrompt(promptText);
  if (!analysis.isValid) {
    return { sessions, error: analysis.error };
  }

  const now = new Date();
  const timeLabel = now.toTimeString().slice(0, 5);
  const userMessage = {
    id: `msg-u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    role: 'user',
    text: String(promptText).trim(),
    timestamp: timeLabel,
    detectedTone: analysis.detectedTone,
  };

  const modelMessage = {
    id: `msg-m-${Date.now() + 1}-${Math.random().toString(36).slice(2, 6)}`,
    role: 'model',
    text: analysis.response,
    timestamp: timeLabel,
    reflectionTag: analysis.reflectionTag,
    groundingStep: analysis.groundingStep,
  };

  const updatedSessions = sessions.map((session) => {
    if (session.id !== sessionId) {
      return session;
    }
    const isFirstMessage = session.messages.length === 0;
    return {
      ...session,
      title: isFirstMessage ? buildSessionTitle(promptText) : session.title,
      category: analysis.category || session.category,
      moodState: analysis.detectedTone || session.moodState,
      reliefTechnique: analysis.reliefTechnique || session.reliefTechnique,
      updatedAt: now.toISOString(),
      messages: [...session.messages, userMessage, modelMessage],
    };
  });

  return {
    sessions: updatedSessions,
    userMessage,
    modelMessage,
    error: null,
  };
}

/**
 * Delete a single session from history by id.
 * If the list becomes empty, automatically seed a fresh empty sanctuary session
 * so the user always has an active conversation canvas.
 */
export function deleteSessionById(sessions, sessionIdToDelete, currentActiveId) {
  const remaining = sessions.filter((s) => s.id !== sessionIdToDelete);
  if (remaining.length === 0) {
    const fallback = createNewSession('New chat');
    return {
      sessions: [fallback],
      activeSessionId: fallback.id,
    };
  }

  const nextActiveId =
    currentActiveId === sessionIdToDelete ? remaining[0].id : currentActiveId;

  return {
    sessions: remaining,
    activeSessionId: nextActiveId,
  };
}

/**
 * Clear all conversation history at once and return a single clean empty session.
 */
export function clearAllSessionHistory() {
  const fresh = createNewSession('New chat');
  return {
    sessions: [fresh],
    activeSessionId: fresh.id,
  };
}

/**
 * Filter sessions by search query or category.
 */
export function filterSessionHistory(sessions, searchQuery = '') {
  const q = String(searchQuery || '').trim().toLowerCase();
  if (!q) {
    return sessions;
  }
  return sessions.filter((session) => {
    const titleMatch = session.title.toLowerCase().includes(q);
    const categoryMatch = (session.category || '').toLowerCase().includes(q);
    const messageMatch = (session.messages || []).some((m) =>
      m.text.toLowerCase().includes(q)
    );
    return titleMatch || categoryMatch || messageMatch;
  });
}

/**
 * Generate the 4-7-8 breathing exercise step sequence for N breath cycles.
 * Sequence:
 * - Countdown: "Let's get started in 3" (1s), "Let's get started in 2" (1s), "Let's get started in 1" (1s)
 * - "Go!" (1s)
 * - Repeated `cycles` times:
 *   - "Take a breath now" (4s internal timer, no timer displayed)
 *   - "Hold!" (7s internal timer, no timer displayed)
 *   - "release slowly!" (8s internal timer, no timer displayed)
 */
export function buildBreathingTimeline478(rawCycles = 3) {
  const parsed = parseInt(rawCycles, 10);
  const cycles = Number.isNaN(parsed) ? 1 : Math.min(20, Math.max(1, parsed));

  const steps = [
    { phase: 'countdown', text: "Let's get started in 3", durationMs: 1000, cycle: 0, totalCycles: cycles },
    { phase: 'countdown', text: "Let's get started in 2", durationMs: 1000, cycle: 0, totalCycles: cycles },
    { phase: 'countdown', text: "Let's get started in 1", durationMs: 1000, cycle: 0, totalCycles: cycles },
    { phase: 'go', text: 'Go!', durationMs: 1000, cycle: 0, totalCycles: cycles },
  ];

  for (let c = 1; c <= cycles; c += 1) {
    steps.push({
      phase: 'inhale',
      text: 'Breathe in air to fill up your lungs',
      durationMs: 4000,
      cycle: c,
      totalCycles: cycles,
    });
    steps.push({
      phase: 'hold',
      text: 'Hold!',
      durationMs: 7000,
      cycle: c,
      totalCycles: cycles,
    });
    steps.push({
      phase: 'release',
      text: 'Release air slowly',
      durationMs: 8000,
      cycle: c,
      totalCycles: cycles,
    });
  }

  return steps;
}

