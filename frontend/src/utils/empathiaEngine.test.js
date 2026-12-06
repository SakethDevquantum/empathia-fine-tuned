import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRIVACY_NOTE,
  INITIAL_SESSIONS,
  analyzeEmotionalPrompt,
  buildSessionTitle,
  createNewSession,
  appendExchangeToSessions,
  deleteSessionById,
  clearAllSessionHistory,
  filterSessionHistory,
  buildBreathingTimeline478,
} from './empathiaEngine.js';

test('privacy note matches exact user requirement', () => {
  assert.equal(
    PRIVACY_NOTE,
    'Feel free to share your problems, it only stays between us and no content is collected'
  );
});

test('analyzeEmotionalPrompt rejects empty input and classifies emotional tones accurately', () => {
  const emptyResult = analyzeEmotionalPrompt('   ');
  assert.equal(emptyResult.isValid, false);

  const lonelyResult = analyzeEmotionalPrompt('I feel so lonely and invisible lately.');
  assert.equal(lonelyResult.isValid, true);
  assert.equal(lonelyResult.detectedTone, 'Solitude & Longing to be Heard');
  assert.ok(lonelyResult.response.length > 20);

  const stressResult = analyzeEmotionalPrompt('I am exhausted from work deadlines and pressure.');
  assert.equal(stressResult.isValid, true);
  assert.equal(stressResult.detectedTone, 'Overwhelm & Nervous System Fatigue');
});

test('appendExchangeToSessions appends user prompt and empathetic response and updates session title on first message', () => {
  const fresh = createNewSession();
  const result = appendExchangeToSessions(
    [fresh],
    fresh.id,
    'My heart feels heavy and sad tonight'
  );

  assert.equal(result.error, null);
  assert.equal(result.sessions[0].messages.length, 2);
  assert.equal(result.sessions[0].messages[0].role, 'user');
  assert.equal(result.sessions[0].messages[1].role, 'model');
  assert.equal(result.sessions[0].title, 'My heart feels heavy...');
});

test('deleteSessionById removes target session and selects next available session or creates fallback', () => {
  const sample = [...INITIAL_SESSIONS];
  const firstId = sample[0].id;
  const secondId = sample[1].id;

  const afterFirstDelete = deleteSessionById(sample, firstId, firstId);
  assert.equal(afterFirstDelete.sessions.length, sample.length - 1);
  assert.equal(afterFirstDelete.activeSessionId, secondId);

  // Deleting last remaining session creates a fresh empty session
  const singleList = [sample[0]];
  const afterLastDelete = deleteSessionById(singleList, sample[0].id, sample[0].id);
  assert.equal(afterLastDelete.sessions.length, 1);
  assert.equal(afterLastDelete.sessions[0].messages.length, 0);
});

test('clearAllSessionHistory resets history to a single empty sanctuary session', () => {
  const cleared = clearAllSessionHistory();
  assert.equal(cleared.sessions.length, 1);
  assert.equal(cleared.sessions[0].messages.length, 0);
  assert.equal(cleared.activeSessionId, cleared.sessions[0].id);
});

test('filterSessionHistory filters by title, category, or message content', () => {
  const filtered = filterSessionHistory(INITIAL_SESSIONS, 'deadlines');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'session-burnout-01');

  const griefFiltered = filterSessionHistory(INITIAL_SESSIONS, 'hollow ache');
  assert.equal(griefFiltered.length, 1);
  assert.equal(griefFiltered[0].id, 'session-grief-03');
});

test('buildSessionTitle truncates to a few words and appends ... cleanly', () => {
  const longText = 'My heart feels unusually heavy today and I do not want to burden people';
  const title = buildSessionTitle(longText);
  assert.equal(title, 'My heart feels unusually...');
  assert.ok(title.endsWith('...'));

  const shortText = 'Feeling very lonely';
  assert.equal(buildSessionTitle(shortText), 'Feeling very lonely');
});

test('buildBreathingTimeline478 builds 3-2-1 countdown, Go!, and N cycles of 4s-7s-8s steps', () => {
  const steps = buildBreathingTimeline478(5);
  // 4 intro steps (3, 2, 1, Go!) + 5 cycles * 3 steps = 19 steps
  assert.equal(steps.length, 19);
  assert.equal(steps[0].text, "Let's get started in 3");
  assert.equal(steps[1].text, "Let's get started in 2");
  assert.equal(steps[2].text, "Let's get started in 1");
  assert.equal(steps[3].text, 'Go!');
  assert.equal(steps[4].text, 'Breathe in air to fill up your lungs');
  assert.equal(steps[4].durationMs, 4000);
  assert.equal(steps[5].text, 'Hold!');
  assert.equal(steps[5].durationMs, 7000);
  assert.equal(steps[6].text, 'Release air slowly');
  assert.equal(steps[6].durationMs, 8000);
  assert.equal(steps[18].cycle, 5);
  assert.equal(steps[18].text, 'Release air slowly');
});
