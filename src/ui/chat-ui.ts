export function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el;
}

export function appendMessage(
  role: "user" | "bot",
  text: string,
  extraClass = ""
): HTMLElement {
  const container = $("messages");
  const el = document.createElement("div");
  el.className = `message ${role} ${extraClass}`.trim();
  el.textContent = text;
  container.appendChild(el);
  container.scrollTop = container.scrollHeight;
  return el;
}

export function showTyping(): void {
  hideTyping();
  const container = $("messages");
  const el = document.createElement("div");
  el.className = "typing";
  el.id = "typing-indicator";
  el.innerHTML = "<span></span><span></span><span></span>";
  container.appendChild(el);
  container.scrollTop = container.scrollHeight;
}

export function hideTyping(): void {
  document.getElementById("typing-indicator")?.remove();
}

export function setQuickReplies(
  labels: string[],
  onPick: (label: string) => void,
  trapChipIndex?: number
): void {
  const bar = $("quick-replies");
  bar.innerHTML = "";
  if (labels.length === 0) {
    bar.hidden = true;
    return;
  }
  bar.hidden = false;
  labels.forEach((label, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip" + (i === trapChipIndex ? " trap" : "");
    btn.textContent = label;
    btn.addEventListener("click", () => onPick(label));
    bar.appendChild(btn);
  });
}

export function clearQuickReplies(): void {
  const bar = $("quick-replies");
  bar.innerHTML = "";
  bar.hidden = true;
}

export function setChatInputEnabled(enabled: boolean): void {
  const input = document.querySelector<HTMLInputElement>("#message-input");
  const btn = document.querySelector<HTMLButtonElement>(".send-btn");
  if (input) input.disabled = !enabled;
  if (btn) btn.disabled = !enabled;
}

export function setCountdownVisible(visible: boolean): void {
  const banner = $("countdown-banner");
  banner.classList.toggle("hidden", !visible);
}

export function startCountdown(seconds: number): () => void {
  const el = $("countdown");
  let remaining = seconds;
  const fmt = (n: number) => {
    const m = Math.floor(n / 60);
    const s = n % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };
  el.textContent = fmt(remaining);
  const id = window.setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) remaining = seconds;
    el.textContent = fmt(remaining);
  }, 1000);
  return () => clearInterval(id);
}

export function flashUiGlitch(): void {
  document.querySelector(".chat-shell")?.classList.add("ui-glitch");
  document.getElementById("bot-avatar")?.classList.add("glitch");
  setTimeout(() => {
    document.querySelector(".chat-shell")?.classList.remove("ui-glitch");
    document.getElementById("bot-avatar")?.classList.remove("glitch");
  }, 200);
}

export function setFooterText(text: string): void {
  $("chat-footer").textContent = text;
  $("chat-footer").classList.add("pulse");
  setTimeout(() => $("chat-footer").classList.remove("pulse"), 400);
}

export function openTermsDialog(): Promise<boolean> {
  const dialog = document.getElementById("terms-dialog") as HTMLDialogElement;
  return new Promise((resolve) => {
    const decline = document.getElementById("terms-decline");
    const onDecline = () => dialog.close("declined");
    decline?.addEventListener("click", onDecline, { once: true });
    dialog.addEventListener(
      "close",
      () => {
        resolve(dialog.returnValue !== "declined" && dialog.returnValue !== "");
      },
      { once: true }
    );
    dialog.showModal();
  });
}

export async function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
