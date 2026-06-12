export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface TrapDef {
  id: string;
  type: string;
  goal: string;
  weight: number;
  minTurn: number;
  requiresLowSkepticism?: boolean;
  requiresHighSkepticism?: boolean;
  requiresHighCompliance?: boolean;
  requiresHighVerbosity?: boolean;
  showCountdown?: boolean;
  showConsentChip?: boolean;
}

export interface TrapsConfig {
  traps: TrapDef[];
  quickReplies: Record<string, string[]>;
  templates: Record<string, string>;
}

export interface UserModel {
  turnCount: number;
  skepticismScore: number;
  complianceScore: number;
  avgResponseLatencyMs: number;
  verbosity: number;
  trapHistory: string[];
  wordMirrors: string[];
  footerTaps: number;
  digTriggers: string[];
  lastMessageAt: number;
  truthMode: boolean;
  sharedCredential: boolean;
}

export interface TrapPick {
  trap: TrapDef;
  quickReplies: string[];
  showCountdown: boolean;
  showConsentChip: boolean;
}
