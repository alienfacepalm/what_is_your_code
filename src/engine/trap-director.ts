import trapsData from "../../data/traps.json";
import type { TrapDef, TrapPick, TrapsConfig, UserModel } from "./types";
import {
  isHighCompliance,
  isHighSkepticism,
  isHighVerbosity,
} from "./user-model";

const config = trapsData as TrapsConfig;

export function getTemplate(trapId: string): string {
  return (
    config.templates[trapId] ??
    config.templates.default ??
    "I'm here to help. Could you tell me more about what you need?"
  );
}

export function getOpeningTemplate(): string {
  return config.templates.opening ?? "Hello — how can I help you today?";
}

function trapEligible(trap: TrapDef, model: UserModel): boolean {
  if (model.turnCount < trap.minTurn) return false;
  if (trap.requiresHighSkepticism && !isHighSkepticism(model)) return false;
  if (trap.requiresHighCompliance && !isHighCompliance(model)) return false;
  if (trap.requiresHighVerbosity && !isHighVerbosity(model)) return false;
  if (
    trap.requiresLowSkepticism &&
    isHighSkepticism(model) &&
    trap.type === "credential"
  ) {
    return false;
  }
  const recentRepeats = model.trapHistory.slice(-3).filter((id) => id === trap.id)
    .length;
  if (recentRepeats >= 2) return false;
  return true;
}

function weightedPick(candidates: TrapDef[]): TrapDef {
  const total = candidates.reduce((s, t) => s + t.weight, 0);
  let r = Math.random() * total;
  for (const t of candidates) {
    r -= t.weight;
    if (r <= 0) return t;
  }
  return candidates[candidates.length - 1];
}

export function pickTrap(model: UserModel): TrapPick {
  const eligible = config.traps.filter((t) => trapEligible(t, model));
  const pool = eligible.length > 0 ? eligible : config.traps;
  const trap = weightedPick(pool);

  const quickReplies =
    config.quickReplies[trap.id] ??
    config.quickReplies[trap.type] ??
    config.quickReplies.default ??
    [];

  return {
    trap,
    quickReplies,
    showCountdown: !!trap.showCountdown,
    showConsentChip: !!trap.showConsentChip,
  };
}

export function recordTrapUsed(model: UserModel, trapId: string): UserModel {
  const next = { ...model, trapHistory: [...model.trapHistory, trapId] };
  return next;
}
