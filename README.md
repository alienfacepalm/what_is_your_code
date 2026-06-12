# what_is_your_code

Mobile-first chat web app disguised as account support. A **TrapDirector** picks psychological angles each turn; **Gemini** (via a stateless Cloudflare Worker) personalizes replies using an in-session **UserModel**. Nothing is stored on your server.

## Local development

```bash
pnpm install
pnpm run build
```

Terminal 1 — frontend:

```bash
pnpm run dev
```

Terminal 2 — Worker + API proxy (needs Gemini key):

```bash
# Create .dev.vars with: GEMINI_API_KEY=your_key_here
pnpm run worker:dev
```

Without the Worker, the app falls back to template replies (still playable).

Get a free Gemini API key: [Google AI Studio](https://aistudio.google.com/apikey)

## Deploy (Cloudflare Pages + Worker)

```bash
pnpm run build
pnpm exec wrangler secret put GEMINI_API_KEY
pnpm run deploy
```

`wrangler.toml` serves `dist/` as static assets and routes `/api/chat` to the Worker.

## Easter eggs (soft loop)

- Long-press the header (3s) — glitch message
- Tap footer repeatedly — text drifts
- Type “are you real” / “are you a bot” — evasive reply + UI glitch
- Add `?truth=1` to the URL — subtitle/title shift
- 20+ turns without digging — stuck typing indicator

## Ethics

Interactive fiction / awareness demo. Do not impersonate real brands. Real secrets are redacted client-side and never echoed by the bot.
