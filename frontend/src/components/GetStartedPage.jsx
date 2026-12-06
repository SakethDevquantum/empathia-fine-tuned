import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  Wind,
  MessageSquareHeart,
  ArrowRight,
  Lock,
  Waves,
  HeartHandshake,
  Play,
  RotateCcw,
} from 'lucide-react';
import { PRIVACY_NOTE, buildBreathingTimeline478 } from '../utils/empathiaEngine.js';

const HERO_IMAGE_PATH = '/src/assets/images/hero_calm_pine_sanctuary_1796569200546.jpg';
const STREAM_IMAGE_PATH = '/src/assets/images/card_acoustic_forest_stream_1796569201759.jpg';

const EMPATHY_PILLARS = [
  {
    number: '01.',
    title: 'Unrushed Emotional Decompression',
    summary:
      'When sorrow or burnout makes it hard to breathe, Empathia slows the pace down—listening without toxic positivity or dismissive clichés.',
    hoverFloatingTitle: 'Floating Somatic Anchor',
    hoverFloatingMetric: '4-4-6 Paced Breathing Rhythm',
    hoverFloatingDetail:
      'Automatically pairs every response with a physical grounding step to release chest and shoulder tension.',
    accent: 'emerald',
  },
  {
    number: '02.',
    title: 'Compassionate Active Listening',
    summary:
      'Whether you are carrying unspoken grief, loneliness, or heavy exhaustion, every reply acknowledges your exact feelings with warmth and clarity.',
    hoverFloatingTitle: 'Gentle Perspective Framing',
    hoverFloatingMetric: 'Zero Judgment · Warm Presence',
    hoverFloatingDetail:
      'Helps untangle harsh self-criticism and emotional overwhelm at a calm, supportive pace.',
    accent: 'amber',
  },
  {
    number: '03.',
    title: 'Complete History & Privacy Ownership',
    summary:
      'No accounts, no profiles, and no content collection. Review past conversations locally or delete individual threads and full history in one click.',
    hoverFloatingTitle: 'Instant Memory Clear',
    hoverFloatingMetric: 'Zero Content Collected',
    hoverFloatingDetail:
      'You hold total ownership of your conversation list with one-click thread deletion and full history reset.',
    accent: 'sky',
  },
];

const MOOD_PREVIEWS = [
  {
    id: 'sorrow',
    label: 'Heavy Sorrow & Grief',
    promptSample: '"Everyone expects me to be okay by now, but inside I still feel a hollow ache."',
    modelSample:
      '"Wearing a calm mask for the world while carrying a hollow ache inside is exhausting. You never have to perform recovery here—we can sit with the heaviness for as long as you need."',
    groundingCue: 'Drop your shoulders away from your ears and let your breath soften.',
  },
  {
    id: 'exhaustion',
    label: 'Relentless Work Stress',
    promptSample: '"No matter how hard I push, I feel like I am falling behind and cannot rest."',
    modelSample:
      '"Guilt during rest happens when your nervous system treats stillness as a threat. Your fatigue is honest proof that you have already given deeply today."',
    groundingCue: 'Inhale slowly for 4 seconds, hold for 4, and release for 6.',
  },
  {
    id: 'solitude',
    label: 'Feeling Unseen & Alone',
    promptSample: '"Even around people, I feel like nobody understands what I am carrying lately."',
    modelSample:
      '"Feeling like an outsider looking through glass is one of the loneliest aches. Right here, you have undivided attention—no judgment and no rush."',
    groundingCue: 'Feel both feet resting firmly against the floor beneath you.',
  },
];

export default function GetStartedPage({
  onEnterChat,
  onStartWithPrompt,
}) {
  const [hoveredPillar, setHoveredPillar] = useState(null);
  const [selectedMoodId, setSelectedMoodId] = useState('sorrow');
  const [heroImageError, setHeroImageError] = useState(false);
  const [streamImageError, setStreamImageError] = useState(false);
  const [hoverPreviewCard, setHoverPreviewCard] = useState(false);

  // Interactive 4-7-8 Take a Deep Breath state
  const [breathCountInput, setBreathCountInput] = useState(3);
  const [breathingStatus, setBreathingStatus] = useState('idle'); // 'idle' | 'running' | 'completed'
  const [breathingSteps, setBreathingSteps] = useState([]);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const breathingTimerRef = useRef(null);

  useEffect(() => {
    if (breathingStatus !== 'running' || breathingSteps.length === 0) {
      return undefined;
    }

    const activeStep = breathingSteps[currentStepIndex];
    if (!activeStep) {
      setBreathingStatus('completed');
      return undefined;
    }

    breathingTimerRef.current = setTimeout(() => {
      if (currentStepIndex + 1 < breathingSteps.length) {
        setCurrentStepIndex((prev) => prev + 1);
      } else {
        setBreathingStatus('completed');
      }
    }, activeStep.durationMs);

    return () => {
      if (breathingTimerRef.current) {
        clearTimeout(breathingTimerRef.current);
      }
    };
  }, [breathingStatus, currentStepIndex, breathingSteps]);

  const handleStartBreathing = () => {
    if (breathingTimerRef.current) {
      clearTimeout(breathingTimerRef.current);
    }
    const timeline = buildBreathingTimeline478(breathCountInput);
    setBreathingSteps(timeline);
    setCurrentStepIndex(0);
    setBreathingStatus('running');
  };

  const handleStopBreathing = () => {
    if (breathingTimerRef.current) {
      clearTimeout(breathingTimerRef.current);
    }
    setBreathingStatus('idle');
    setCurrentStepIndex(0);
  };

  const currentBreathingStep =
    breathingStatus === 'running' ? breathingSteps[currentStepIndex] : null;

  const activeMood =
    MOOD_PREVIEWS.find((item) => item.id === selectedMoodId) || MOOD_PREVIEWS[0];

  return (
    <div className="min-h-screen bg-[#0B1114] text-[#F1F5F4] flex flex-col">
      {/* Top Bar Contract */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-8 px-6 lg:px-12 py-4 bg-[#0B1114]/90 backdrop-blur-md border-b border-slate-800/80">
        <a
          href="#top"
          className="text-xl font-bold tracking-tight text-[#F1F5F4] font-display whitespace-nowrap shrink-0"
        >
          Empathia
        </a>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#94A3B8]">
          <a
            href="#privacy-pledge"
            className="hover:text-[#F1F5F4] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Privacy Pledge
          </a>
          <a
            href="#how-it-relieves"
            className="hover:text-[#F1F5F4] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Empathy Approach
          </a>
          <a
            href="#interactive-preview"
            className="hover:text-[#F1F5F4] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Response Preview
          </a>
          <a
            href="#grounding-practice"
            className="hover:text-[#F1F5F4] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Calm Grounding
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onEnterChat}
            className="px-4 py-2 text-sm font-semibold text-[#062019] bg-[#10B981] hover:bg-[#34D399] rounded-lg transition-transform duration-150 hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Get Started
          </button>
        </div>
      </header>

      {/* Mandatory Visible Privacy Note Banner */}
      <section
        id="privacy-pledge"
        aria-label="Confidentiality Notice"
        className="bg-[#121C21] border-b border-emerald-900/50 px-6 lg:px-12 py-3"
      >
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-sm text-emerald-200 font-medium">
            <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0" />
            <p className="tracking-wide" data-testid="privacy-guarantee-note">
              Feel free to share your problems, it only stays between us and no content is collected
            </p>
          </div>
          <div className="text-xs font-mono text-[#94A3B8] whitespace-nowrap shrink-0">
            <span>No Login or Profile Required</span>
            <span aria-hidden="true" className="mx-2">·</span>
            <span>100% Private</span>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 lg:px-12 py-10 lg:py-14 space-y-16">
        {/* Hero Split Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Column: Proposition & Get Started CTA */}
          <div className="lg:col-span-7 flex flex-col justify-between bg-[#121C21] border border-slate-800/90 rounded-2xl p-7 lg:p-10 relative overflow-hidden">
            <div className="space-y-6">
              <div className="flex items-center gap-2 text-xs font-mono text-[#10B981]">
                <span>A Calm Companion for Heavy Days</span>
                <span aria-hidden="true">·</span>
                <span>Zero Accounts or Tracking</span>
              </div>

              <h1
                className="font-display font-bold text-[#F1F5F4] tracking-tight leading-[1.12]"
                style={{
                  fontSize: 'clamp(2.25rem, 3.8vw, 3.5rem)',
                  textWrap: 'balance',
                }}
              >
                When sorrow or stress feels too heavy to carry alone, speak with a friend who listens.
              </h1>

              <p className="text-base lg:text-lg text-[#94A3B8] leading-relaxed max-w-2xl">
                Empathia is a calm, judgment-free companion built for moments of sadness, exhaustion, and quiet overwhelm. Share what weighs on your chest and receive grounded, empathetic responses designed to relieve tension—with zero profiles, zero sign-ups, and total privacy.
              </p>

              {/* Prominent Privacy Guarantee Card with On-Hover Floating Inspection */}
              <div
                onMouseEnter={() => setHoverPreviewCard(true)}
                onMouseLeave={() => setHoverPreviewCard(false)}
                className="relative group bg-[#18252C]/90 border border-emerald-800/50 rounded-xl p-5 transition-all duration-200 hover:-translate-y-1 hover:border-[#10B981]"
              >
                <div className="flex items-start gap-3.5">
                  <Lock className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="text-xs font-mono text-emerald-300/90">
                      Private Confidentiality Guarantee · Hover to inspect privacy promise
                    </div>
                    <p className="text-sm lg:text-base font-semibold text-[#F1F5F4]">
                      "{PRIVACY_NOTE}"
                    </p>
                  </div>
                </div>

                {/* On-Hover Floating UI Panel */}
                <div
                  className={`mt-3 pt-3 border-t border-slate-700/70 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs transition-all duration-200 ${
                    hoverPreviewCard
                      ? 'opacity-100 translate-y-0'
                      : 'opacity-85 group-hover:opacity-100'
                  }`}
                >
                  <div className="bg-[#0B1114]/90 rounded-lg p-2.5 border border-slate-800">
                    <div className="font-mono text-[#10B981] font-medium">No Authentication</div>
                    <div className="text-[#94A3B8] mt-0.5">No email, password, or profile ever asked.</div>
                  </div>
                  <div className="bg-[#0B1114]/90 rounded-lg p-2.5 border border-slate-800">
                    <div className="font-mono text-[#F59E0B] font-medium">Private Conversations</div>
                    <div className="text-[#94A3B8] mt-0.5">Your words stay strictly between us.</div>
                  </div>
                  <div className="bg-[#0B1114]/90 rounded-lg p-2.5 border border-slate-800">
                    <div className="font-mono text-[#38BDF8] font-medium">Instant Deletion</div>
                    <div className="text-[#94A3B8] mt-0.5">Delete any thread or wipe history immediately.</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Primary CTA */}
            <div className="pt-8 mt-8 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <button
                type="button"
                onClick={onEnterChat}
                className="inline-flex items-center justify-center gap-3 px-6 py-3.5 text-base font-semibold text-[#062019] bg-[#10B981] hover:bg-[#34D399] rounded-xl transition-all duration-200 hover:-translate-y-0.5 shadow-lg shadow-emerald-950/50 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Get Started</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="text-xs text-[#94A3B8] font-mono">
                <span>Always Here to Listen</span>
                <span aria-hidden="true" className="mx-2">·</span>
                <span>Zero Content Collected</span>
              </div>
            </div>
          </div>

          {/* Right Column: Visual Showcase with Floating On-Hover Atmospheric Card */}
          <div className="lg:col-span-5 flex flex-col justify-between bg-[#121C21] border border-slate-800/90 rounded-2xl overflow-hidden relative group">
            <div className="relative h-72 lg:h-full min-h-[340px] w-full overflow-hidden">
              {!heroImageError ? (
                <img
                  src={HERO_IMAGE_PATH}
                  alt="Serene Nordic timber room overlooking a misty emerald pine valley and still lake at dawn"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImageError(true)}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#122422] via-[#121C21] to-[#0B1114] flex flex-col items-center justify-center p-8 text-center">
                  <Wind className="w-12 h-12 text-[#10B981] mb-3" />
                  <p className="font-display text-lg font-semibold text-[#F1F5F4]">
                    Nordic Pine & Still Water
                  </p>
                  <p className="text-xs text-[#94A3B8] mt-1">
                    Quiet space for unhurried emotional reflection
                  </p>
                </div>
              )}

              {/* Measured dark contrast scrim */}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B1114] via-[#0B1114]/45 to-transparent" />

              {/* Floating Interactive Card inside Hero Image that expands on hover */}
              <div className="absolute bottom-5 left-5 right-5 bg-[#121C21]/95 backdrop-blur-md border border-slate-700/80 rounded-xl p-5 transition-all duration-200 group-hover:-translate-y-1.5 group-hover:border-[#10B981]/70">
                <div className="flex items-center justify-between text-xs font-mono text-[#94A3B8] mb-2">
                  <span>CALM ATMOSPHERE</span>
                  <span className="text-[#10B981]">4-7-8 Grounding Active</span>
                </div>
                <p className="text-sm font-medium text-[#F1F5F4] leading-snug">
                  "You do not have to carry everything neatly today. Speak freely—no words leave this room."
                </p>
                <div className="mt-3 pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-[#94A3B8]">
                  <span>Hover cards across this page to preview relief tools</span>
                  <button
                    type="button"
                    onClick={onEnterChat}
                    className="text-[#10B981] hover:underline font-medium cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Get Started →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Interactive On-Hover Floating Pillars (Empathy Approach) */}
        <section id="how-it-relieves" className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
            <div>
              <div className="text-xs font-mono text-[#10B981] mb-1">
                EMPATHY APPROACH · HOVER CARDS FOR FLOATING INSIGHT
              </div>
              <h2 className="text-2xl lg:text-3xl font-bold font-display text-[#F1F5F4] tracking-tight">
                Designed to relieve stress without invading your privacy
              </h2>
            </div>
            <p className="text-sm text-[#94A3B8] max-w-md">
              Hover over any card below to reveal how Empathia supports you through heavy emotional moments.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {EMPATHY_PILLARS.map((pillar, idx) => {
              const isHovered = hoveredPillar === idx;
              return (
                <div
                  key={pillar.number}
                  onMouseEnter={() => setHoveredPillar(idx)}
                  onMouseLeave={() => setHoveredPillar(null)}
                  className="group relative bg-[#121C21] border border-slate-800/90 hover:border-[#10B981]/80 rounded-2xl p-6 transition-all duration-200 hover:-translate-y-1.5 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs font-mono text-[#94A3B8]">
                      <span className="text-[#10B981] font-semibold">{pillar.number}</span>
                      <span>Hover for floating detail</span>
                    </div>
                    <h3 className="text-lg font-bold font-display text-[#F1F5F4]">
                      {pillar.title}
                    </h3>
                    <p className="text-sm text-[#94A3B8] leading-relaxed">
                      {pillar.summary}
                    </p>
                  </div>

                  {/* Floating UI Card that elevates on hover */}
                  <div
                    className={`mt-6 bg-[#18252C] border rounded-xl p-4 transition-all duration-200 ${
                      isHovered
                        ? 'border-[#10B981] -translate-y-1 shadow-xl shadow-black/50'
                        : 'border-slate-700/70'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-mono mb-1.5">
                      <span className="text-[#F1F5F4] font-medium">
                        {pillar.hoverFloatingTitle}
                      </span>
                      <span className="text-[#F59E0B]">{pillar.hoverFloatingMetric}</span>
                    </div>
                    <p className="text-xs text-[#94A3B8] leading-relaxed">
                      {pillar.hoverFloatingDetail}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 3: Interactive Mood & Response Preview + Calm Grounding Practice Card */}
        <section
          id="interactive-preview"
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch"
        >
          {/* Left 7 cols: Interactive Emotional Relief Simulator */}
          <div className="lg:col-span-7 bg-[#121C21] border border-slate-800/90 rounded-2xl p-7 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="text-xs font-mono text-[#10B981]">
                LIVE EMPATHY PREVIEW · SELECT A FEELING OR START DIRECTLY
              </div>
              <h2 className="text-2xl font-bold font-display text-[#F1F5F4]">
                See how Empathia responds to heavy moments
              </h2>
              <p className="text-sm text-[#94A3B8]">
                Choose an emotional state below to see how Empathia validates your feelings and offers a calm physical grounding step, or click to start chatting right away.
              </p>
            </div>

            {/* Segmented Control */}
            <div className="flex flex-wrap items-center gap-2 p-1.5 bg-[#0B1114] border border-slate-800 rounded-xl">
              {MOOD_PREVIEWS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedMoodId(item.id)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedMoodId === item.id
                      ? 'bg-[#10B981] text-[#062019] font-semibold'
                      : 'text-[#94A3B8] hover:text-[#F1F5F4]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Preview Dialogue Exchange */}
            <div className="space-y-4 bg-[#0B1114] border border-slate-800/90 rounded-xl p-5">
              <div className="space-y-1">
                <div className="text-xs font-mono text-[#94A3B8]">
                  SHARED FEELING · {activeMood.label}
                </div>
                <p className="text-sm text-[#F1F5F4] italic">{activeMood.promptSample}</p>
              </div>

              <div className="pt-3 border-t border-slate-800/80 space-y-2">
                <div className="text-xs font-mono text-[#10B981]">
                  EMPATHIA RESPONSE
                </div>
                <p className="text-sm text-slate-200 leading-relaxed">
                  {activeMood.modelSample}
                </p>
                <div className="pt-2 flex items-center gap-2 text-xs font-mono text-[#F59E0B]">
                  <Wind className="w-3.5 h-3.5 shrink-0" />
                  <span>Grounding Cue: {activeMood.groundingCue}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <button
                type="button"
                onClick={() =>
                  onStartWithPrompt(activeMood.promptSample.replace(/^"|"$/g, ''))
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#062019] bg-[#10B981] hover:bg-[#34D399] rounded-xl transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <MessageSquareHeart className="w-4 h-4" />
                <span>Talk About This Now</span>
              </button>

              <span className="text-xs text-[#94A3B8]">
                Zero data collected · Stays between us
              </span>
            </div>
          </div>

          {/* Right 5 cols: Calm Grounding & Interactive 4-7-8 Take a Deep Breath Card */}
          <div
            id="grounding-practice"
            className="lg:col-span-5 bg-[#121C21] border border-slate-800/90 rounded-2xl overflow-hidden flex flex-col justify-between group"
          >
            <div className="relative h-44 overflow-hidden">
              {!streamImageError ? (
                <img
                  src={STREAM_IMAGE_PATH}
                  alt="Clear mountain stream flowing over dark slate stones in a sunlit cedar forest"
                  referrerPolicy="no-referrer"
                  onError={() => setStreamImageError(true)}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="w-full h-full bg-[#18252C] flex items-center justify-center">
                  <Waves className="w-10 h-10 text-[#10B981]" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#121C21] via-[#121C21]/40 to-transparent" />
              <div className="absolute bottom-3 left-5 right-5 flex items-center justify-between text-xs font-mono text-emerald-300">
                <span>CALM GROUNDING</span>
                <span>4-7-8 BREATHING RULE</span>
              </div>
            </div>

            <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
              <div className="space-y-1.5">
                <h3 className="text-xl font-bold font-display text-[#F1F5F4]">
                  Take a Deep Breath (4-7-8 Rule)
                </h3>
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  Choose how many in-and-out breath cycles you want to practice and press Start to be guided quietly at your own pace.
                </p>
              </div>

              {/* Breath Cycle Count Option */}
              <div className="bg-[#0B1114] border border-slate-800 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="breath-cycles-input"
                    className="text-xs font-medium text-[#F1F5F4]"
                  >
                    In & out breathings (cycles):
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[1, 3, 5].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        disabled={breathingStatus === 'running'}
                        onClick={() => setBreathCountInput(preset)}
                        className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors cursor-pointer ${
                          Number(breathCountInput) === preset
                            ? 'bg-[#10B981] text-[#062019] font-semibold'
                            : 'bg-[#121C21] text-[#94A3B8] hover:text-[#F1F5F4]'
                        } disabled:opacity-50`}
                      >
                        {preset}
                      </button>
                    ))}
                    <input
                      id="breath-cycles-input"
                      type="number"
                      min={1}
                      max={20}
                      disabled={breathingStatus === 'running'}
                      value={breathCountInput}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        setBreathCountInput(
                          Number.isNaN(val) ? 1 : Math.min(20, Math.max(1, val))
                        );
                      }}
                      className="w-14 px-2 py-1 text-xs font-mono text-center bg-[#121C21] border border-slate-700 rounded-md text-[#F1F5F4] focus:outline-none focus:border-[#10B981] disabled:opacity-50 tabular-nums"
                    />
                  </div>
                </div>
              </div>

              {/* Live 4-7-8 Breathing Stage Display */}
              <div
                data-testid="calm-grounding-breather"
                className="bg-[#0B1114] border border-emerald-900/60 rounded-xl p-5 min-h-[135px] flex flex-col items-center justify-center text-center relative overflow-hidden"
              >
                {breathingStatus === 'idle' && (
                  <div className="space-y-3 w-full">
                    <div className="text-xs text-[#94A3B8]">
                      Inhale quietly · Hold gently · Release slowly
                    </div>
                    <button
                      type="button"
                      onClick={handleStartBreathing}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#062019] bg-[#10B981] hover:bg-[#34D399] rounded-xl transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      <span>Start</span>
                    </button>
                  </div>
                )}

                {breathingStatus === 'running' && currentBreathingStep && (
                  <div className="space-y-3 w-full">
                    {currentBreathingStep.cycle > 0 && (
                      <div className="text-xs font-mono text-[#94A3B8] tabular-nums">
                        Breath {currentBreathingStep.cycle} of{' '}
                        {currentBreathingStep.totalCycles}
                      </div>
                    )}

                    {/* Animated cue text with zero visible timer during 4s, 7s, 8s phases */}
                    <div
                      key={`${currentStepIndex}-${currentBreathingStep.text}`}
                      className={`text-xl sm:text-2xl font-bold font-display tracking-tight transition-all duration-300 ${
                        currentBreathingStep.phase === 'inhale'
                          ? 'text-[#10B981]'
                          : currentBreathingStep.phase === 'hold'
                          ? 'text-[#F59E0B]'
                          : currentBreathingStep.phase === 'release'
                          ? 'text-[#38BDF8]'
                          : 'text-[#F1F5F4]'
                      }`}
                    >
                      {currentBreathingStep.text}
                    </div>

                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={handleStopBreathing}
                        className="inline-flex items-center gap-1.5 px-3 py-1 text-xs text-[#94A3B8] hover:text-[#F1F5F4] bg-[#121C21] border border-slate-800 rounded-lg cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>
                )}

                {breathingStatus === 'completed' && (
                  <div className="space-y-3 w-full">
                    <div className="text-base font-bold font-display text-[#10B981]">
                      Well done. Take a moment to notice the calm.
                    </div>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={handleStartBreathing}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#062019] bg-[#10B981] hover:bg-[#34D399] rounded-lg cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Breathe Again</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={onEnterChat}
                className="w-full py-2.5 px-4 text-sm font-semibold text-[#F1F5F4] bg-[#18252C] hover:bg-[#1E2E37] border border-slate-700 rounded-xl transition-all duration-150 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                Get Started →
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-800/80 bg-[#0B1114] px-6 lg:px-12 py-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#94A3B8]">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-[#F1F5F4]">Empathia</span>
            <span aria-hidden="true">·</span>
            <span>Empathetic Companion for Heavy Days</span>
          </div>
          <div className="text-center sm:text-right text-emerald-300/90 font-medium">
            {PRIVACY_NOTE}
          </div>
        </div>
      </footer>
    </div>
  );
}
