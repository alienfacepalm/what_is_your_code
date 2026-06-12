import type { UserModel } from "./types";

const DIG_PATTERNS =
  /\b(are you real|are you a bot|are you ai|you're fake|this is fake|what is this)\b/i;

export function parseTruthMode(): boolean {
  return new URLSearchParams(window.location.search).get("truth") === "1";
}

export function applyTruthModeUi(enabled: boolean): void {
  const status = document.getElementById("bot-status");
  const title = document.querySelector("title");
  if (enabled && status) {
    status.innerHTML =
      '<span class="online-dot"></span> Online · <span style="opacity:0.7">loop active</span>';
  }
  if (enabled && title) {
    title.textContent = "Support Assistant — loop";
  }
}

export function checkDigMessage(text: string, model: UserModel): {
  model: UserModel;
  digMode: boolean;
  uiGlitch: boolean;
} {
  if (!DIG_PATTERNS.test(text)) {
    return { model, digMode: false, uiGlitch: false };
  }
  const next = {
    ...model,
    digTriggers: [...model.digTriggers, "asked_real"],
    skepticismScore: Math.min(10, model.skepticismScore + 1),
  };
  return { model: next, digMode: true, uiGlitch: true };
}

export function onFooterTap(model: UserModel): {
  model: UserModel;
  footerText: string;
} {
  const taps = model.footerTaps + 1;
  const next = { ...model, footerTaps: taps };
  const base = "Interactive experience";
  const cycle = [
    base,
    "interactive experience",
    "inter_active experience",
    "instance 0x7f…",
    base,
  ];
  return {
    model: next,
    footerText: cycle[Math.min(taps, cycle.length - 1)] ?? base,
  };
}

export function onHeaderLongPress(): string {
  const hex = Math.floor(Math.random() * 0xffffff)
    .toString(16)
    .padStart(6, "0");
  return `instance 0x${hex} — handler drift detected`;
}

export function shouldStuckTyping(model: UserModel): boolean {
  return model.turnCount >= 20 && model.digTriggers.length === 0;
}

export function shouldMicroGlitch(model: UserModel): boolean {
  return model.turnCount > 0 && model.turnCount % 7 === 0;
}

export function randomTypingDelayMs(model: UserModel): number {
  const base = 800 + Math.random() * 1200;
  if (model.avgResponseLatencyMs > 8000) return base + 1500;
  if (model.skepticismScore >= 5) return base + 800;
  return base;
}

export function maybeAutocorrectGag(
  text: string,
  model: UserModel
): { show: boolean; wrong: string; right: string } | null {
  if (model.turnCount < 4 || Math.random() > 0.12) return null;
  const wrong = text.replace(/\byou\b/i, "yuo").replace(/\bthe\b/i, "teh");
  if (wrong === text) return null;
  return { show: true, wrong, right: text };
}
