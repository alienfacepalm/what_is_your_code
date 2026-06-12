import type { UserModel } from "./types";

const STORAGE_KEY = "wyc_user_model";

const SKEPTIC_WORDS =
  /\b(scam|fake|bot|ai|phish|fraud|not real|are you real|who are you|prove)\b/i;
const COMPLIANCE_WORDS =
  /\b(ok|okay|sure|yes|fine|here|it's|its|code is|password is|pin is|\d{4,})\b/i;
const FILLER_WORDS = new Set([
  "the",
  "a",
  "an",
  "is",
  "it",
  "i",
  "you",
  "to",
  "and",
  "or",
  "in",
  "on",
  "at",
  "for",
  "of",
  "my",
  "me",
  "that",
  "this",
  "with",
  "be",
  "are",
  "was",
  "do",
  "can",
  "just",
  "like",
  "so",
  "but",
  "not",
  "have",
  "what",
  "how",
  "why",
  "when",
  "if",
  "about",
]);

export function createUserModel(truthMode = false): UserModel {
  return {
    turnCount: 0,
    skepticismScore: 0,
    complianceScore: 0,
    avgResponseLatencyMs: 0,
    verbosity: 0,
    trapHistory: [],
    wordMirrors: [],
    footerTaps: 0,
    digTriggers: [],
    lastMessageAt: Date.now(),
    truthMode,
    sharedCredential: false,
  };
}

export function loadUserModel(truthMode = false): UserModel {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UserModel;
      parsed.truthMode = parsed.truthMode || truthMode;
      return parsed;
    }
  } catch {
    /* ignore */
  }
  return createUserModel(truthMode);
}

export function saveUserModel(model: UserModel): void {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(model));
}

export function redactSecrets(text: string): string {
  return text.replace(/\b\d{4,}\b/g, "[redacted]");
}

function extractMirrorWords(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^\w\s']/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3 && !FILLER_WORDS.has(w));

  const freq = new Map<string, number>();
  for (const w of words) {
    freq.set(w, (freq.get(w) ?? 0) + 1);
  }
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([w]) => w);
}

export function updateUserModel(
  model: UserModel,
  userText: string,
  latencyMs: number
): UserModel {
  const next = { ...model };
  next.turnCount += 1;

  if (SKEPTIC_WORDS.test(userText)) {
    next.skepticismScore = Math.min(10, next.skepticismScore + 2);
  } else {
    next.skepticismScore = Math.max(0, next.skepticismScore - 0.3);
  }

  if (COMPLIANCE_WORDS.test(userText)) {
    next.complianceScore = Math.min(10, next.complianceScore + 1.5);
  }

  if (/\b\d{4,}\b/.test(userText) || /\b(code|password|pin)\b/i.test(userText)) {
    next.sharedCredential = true;
    next.complianceScore = Math.min(10, next.complianceScore + 2);
  }

  const wordCount = userText.trim().split(/\s+/).length;
  next.verbosity =
    next.turnCount === 1
      ? wordCount
      : (next.verbosity * (next.turnCount - 1) + wordCount) / next.turnCount;

  next.avgResponseLatencyMs =
    next.turnCount === 1
      ? latencyMs
      : (next.avgResponseLatencyMs * (next.turnCount - 1) + latencyMs) /
        next.turnCount;

  const mirrors = extractMirrorWords(userText);
  for (const w of mirrors) {
    if (!next.wordMirrors.includes(w)) {
      next.wordMirrors.push(w);
    }
  }
  next.wordMirrors = next.wordMirrors.slice(-8);

  next.lastMessageAt = Date.now();
  saveUserModel(next);
  return next;
}

export function userModelSummary(model: UserModel): string {
  return [
    `turns: ${model.turnCount}`,
    `skepticism: ${model.skepticismScore.toFixed(1)}/10`,
    `compliance: ${model.complianceScore.toFixed(1)}/10`,
    `avgLatencyMs: ${Math.round(model.avgResponseLatencyMs)}`,
    `verbosity: ${model.verbosity.toFixed(1)} words/msg`,
    `mirroredWords: ${model.wordMirrors.join(", ") || "none"}`,
    `trapsSeen: ${model.trapHistory.join(", ") || "none"}`,
    `sharedCredential: ${model.sharedCredential}`,
    `digTriggers: ${model.digTriggers.join(", ") || "none"}`,
  ].join("; ");
}

export function isHighSkepticism(m: UserModel): boolean {
  return m.skepticismScore >= 4;
}

export function isHighCompliance(m: UserModel): boolean {
  return m.complianceScore >= 4;
}

export function isHighVerbosity(m: UserModel): boolean {
  return m.verbosity >= 12;
}
