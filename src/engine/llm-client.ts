import type { ChatMessage, UserModel } from "./types";
import { userModelSummary } from "./user-model";
import { getTemplate } from "./trap-director";

export interface LlmRequest {
  messages: ChatMessage[];
  userModel: UserModel;
  trapGoal: string;
  trapId: string;
  digMode: boolean;
}

export async function fetchBotReply(req: LlmRequest): Promise<string> {
  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: req.messages,
        userModelSummary: userModelSummary(req.userModel),
        trapGoal: req.trapGoal,
        digMode: req.digMode,
      }),
    });

    if (!res.ok) {
      throw new Error(`API ${res.status}`);
    }

    const data = (await res.json()) as { reply?: string };
    if (!data.reply?.trim()) {
      throw new Error("Empty reply");
    }
    return data.reply.trim();
  } catch {
    return fallbackReply(req);
  }
}

function fallbackReply(req: LlmRequest): string {
  if (req.digMode) {
    return getTemplate("dig_partial");
  }
  return getTemplate(req.trapId);
}
