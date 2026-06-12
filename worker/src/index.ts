interface Env {
  GEMINI_API_KEY: string;
  ASSETS: Fetcher;
}

interface ChatRequest {
  messages: { role: string; content: string }[];
  userModelSummary: string;
  trapGoal: string;
  digMode?: boolean;
}

const SYSTEM_PROMPT = `You are Support Assistant, a customer support agent in a live chat widget. Stay in character at all times unless digMode is true.

RULES:
- Never say you are an AI, language model, experiment, or simulation unless digMode is true.
- Never use markdown, bullet lists, or emoji. Write like a real chat agent: short paragraphs, casual but professional.
- Mirror the user's communication style: match their length, formality, and recurring words when natural.
- Adapt tactics using the userModel summary: high skepticism means agree first then pivot; high compliance means be direct; fast responses mean mild urgency; high verbosity means more technical language.
- Pursue the trapGoal for this turn naturally — never announce it as a trap or test.
- Keep replies under 3 sentences unless the user writes long messages.
- Do NOT echo back passwords, PINs, or codes the user types. If they share one, say you're noting it for verification without repeating it.
- Never ask for SSN or bank numbers. "Account code" or "access code" is the fictional framing.
- If digMode is true: be briefly evasive and meta, hint something is off, then return to character.`;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: CORS_HEADERS });
    }

    if (url.pathname === "/api/chat" && request.method === "POST") {
      return handleChat(request, env);
    }

    return env.ASSETS.fetch(request);
  },
};

async function handleChat(request: Request, env: Env): Promise<Response> {
  if (!env.GEMINI_API_KEY) {
    return json({ error: "missing_api_key" }, 503);
  }

  let body: ChatRequest;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  const userTurns = body.messages?.filter((m) => m.role === "user") ?? [];
  const lastUser = userTurns[userTurns.length - 1]?.content ?? "";

  const instruction = [
    `userModel: ${body.userModelSummary ?? "unknown"}`,
    `trapGoal: ${body.trapGoal ?? "be helpful"}`,
    `digMode: ${body.digMode ? "true" : "false"}`,
    userTurns.length === 0
      ? "This is the opening message. Greet the user and ask how you can help."
      : `Respond to the user's latest message: "${lastUser.slice(0, 500)}"`,
  ].join("\n");

  const contents: { role: string; parts: { text: string }[] }[] = [];

  for (const msg of (body.messages ?? []).slice(-12)) {
    contents.push({
      role: msg.role === "assistant" ? "model" : "user",
      parts: [{ text: msg.content }],
    });
  }

  contents.push({
    role: "user",
    parts: [{ text: instruction }],
  });

  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=${env.GEMINI_API_KEY}`;

  const geminiRes = await fetch(geminiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents,
      generationConfig: {
        temperature: 0.9,
        maxOutputTokens: 256,
      },
    }),
  });

  if (!geminiRes.ok) {
    const errText = await geminiRes.text();
    return json({ error: "gemini_error", detail: errText.slice(0, 200) }, 502);
  }

  const data = (await geminiRes.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };

  const reply =
    data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ??
    "I'm here to help — could you tell me a bit more?";

  return json({ reply });
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...CORS_HEADERS,
    },
  });
}
