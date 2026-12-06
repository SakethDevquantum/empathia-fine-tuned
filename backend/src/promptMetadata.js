/**
 * Lightweight prompt metadata classification matching the Empathia React UI cards
 * (detectedTone, category, reliefTechnique, reflectionTag, groundingStep).
 */

export function classifyPromptMetadata(rawText) {
  const lower = String(rawText || "").trim().toLowerCase();

  if (
    lower.includes("lonely") ||
    lower.includes("alone") ||
    lower.includes("nobody") ||
    lower.includes("invisible") ||
    lower.includes("disconnected") ||
    lower.includes("friend")
  ) {
    return {
      detectedTone: "Solitude & Longing to be Heard",
      category: "Solitude & Change",
      reliefTechnique: "Deep Witnessing & Anchor Presence",
      reflectionTag: "Validating the weight of feeling unseen",
      groundingStep: "Take a slow breath and feel your feet resting against the floor.",
    };
  }

  if (
    lower.includes("work") ||
    lower.includes("tired") ||
    lower.includes("exhausted") ||
    lower.includes("stress") ||
    lower.includes("deadline") ||
    lower.includes("overwhelmed") ||
    lower.includes("pressure") ||
    lower.includes("sleep")
  ) {
    return {
      detectedTone: "Overwhelm & Nervous System Fatigue",
      category: "Work & Exhaustion",
      reliefTechnique: "Somatic Decompression & Pacing",
      reflectionTag: "Lowering urgency & honoring fatigue",
      groundingStep: "Inhale gently for 4 seconds, hold for 4, and exhale slowly for 6 seconds.",
    };
  }

  if (
    lower.includes("mistake") ||
    lower.includes("guilt") ||
    lower.includes("regret") ||
    lower.includes("failed") ||
    lower.includes("disappointed") ||
    lower.includes("let down") ||
    lower.includes("good enough")
  ) {
    return {
      detectedTone: "Self-Criticism & Heavy Regret",
      category: "Self-Compassion",
      reliefTechnique: "Cognitive Untangling & Perspective",
      reflectionTag: "Softening harsh internal judgment",
      groundingStep: "Speak to yourself in the tone you would use with a close friend who is hurting.",
    };
  }

  if (
    lower.includes("sad") ||
    lower.includes("cry") ||
    lower.includes("sorrow") ||
    lower.includes("grief") ||
    lower.includes("heavy") ||
    lower.includes("hurt") ||
    lower.includes("ache") ||
    lower.includes("passed away") ||
    lower.includes("died")
  ) {
    return {
      detectedTone: "Sorrow & Emotional Heaviness",
      category: "Sorrow & Heavy Heart",
      reliefTechnique: "Unrushed Emotional Holding",
      reflectionTag: "Holding space for genuine sadness",
      groundingStep: "Allow your breath to soften without forcing yourself to cheer up.",
    };
  }

  return {
    detectedTone: "Reflective & Seeking Understanding",
    category: "Personal Reflection",
    reliefTechnique: "Active Empathetic Listening",
    reflectionTag: "Attentive, non-judgmental companionship",
    groundingStep: "Notice the rhythm of your breathing as you put your thoughts into words.",
  };
}
