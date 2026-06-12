import {
  applyTruthModeUi,
  checkDigMessage,
  maybeAutocorrectGag,
  onFooterTap,
  onHeaderLongPress,
  parseTruthMode,
  randomTypingDelayMs,
  shouldMicroGlitch,
  shouldStuckTyping,
} from "./engine/easter-eggs";
import { fetchBotReply } from "./engine/llm-client";
import {
  getOpeningTemplate,
  pickTrap,
  recordTrapUsed,
} from "./engine/trap-director";
import type { ChatMessage, UserModel } from "./engine/types";
import {
  loadUserModel,
  redactSecrets,
  saveUserModel,
  updateUserModel,
} from "./engine/user-model";
import {
  appendMessage,
  clearQuickReplies,
  delay,
  flashUiGlitch,
  openTermsDialog,
  setChatInputEnabled,
  setCountdownVisible,
  setFooterText,
  setQuickReplies,
  showTyping,
  hideTyping,
  startCountdown,
  $,
} from "./ui/chat-ui";

export class ChatApp {
  private messages: ChatMessage[] = [];
  private model: UserModel;
  private busy = false;
  private lastUserMessageAt = Date.now();
  private stopCountdown: (() => void) | null = null;
  private pendingDigMode = false;

  constructor() {
    const truthMode = parseTruthMode();
    this.model = loadUserModel(truthMode);
    applyTruthModeUi(truthMode);
  }

  init(): void {
    this.bindEvents();
    void this.openingTurn();
  }

  private bindEvents(): void {
    const form = $("input-form");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.querySelector<HTMLInputElement>("#message-input");
      const text = input?.value.trim();
      if (!text || this.busy) return;
      input!.value = "";
      void this.handleUserMessage(text);
    });

    $("chat-footer").addEventListener("click", () => {
      const { model, footerText } = onFooterTap(this.model);
      this.model = model;
      saveUserModel(this.model);
      setFooterText(footerText);
      if (this.model.footerTaps >= 5) {
        this.model.digTriggers = [...this.model.digTriggers, "footer_5"];
        saveUserModel(this.model);
      }
    });

    let pressTimer: number | undefined;
    $("chat-header").addEventListener("touchstart", () => {
      pressTimer = window.setTimeout(() => {
        const msg = onHeaderLongPress();
        appendMessage("bot", msg, "glitch");
        this.model.digTriggers = [...this.model.digTriggers, "header_long"];
        saveUserModel(this.model);
        flashUiGlitch();
      }, 3000);
    });
    const cancelPress = () => {
      if (pressTimer) clearTimeout(pressTimer);
    };
    $("chat-header").addEventListener("touchend", cancelPress);
    $("chat-header").addEventListener("touchmove", cancelPress);
    $("chat-header").addEventListener("mousedown", () => {
      pressTimer = window.setTimeout(() => {
        const msg = onHeaderLongPress();
        appendMessage("bot", msg, "glitch");
        this.model.digTriggers = [...this.model.digTriggers, "header_long"];
        saveUserModel(this.model);
        flashUiGlitch();
      }, 3000);
    });
    $("chat-header").addEventListener("mouseup", cancelPress);
    $("chat-header").addEventListener("mouseleave", cancelPress);
  }

  private async openingTurn(): Promise<void> {
    if (this.messages.length > 0) return;
    this.busy = true;
    setChatInputEnabled(false);

    const pick = pickTrap(this.model);
    this.model = recordTrapUsed(this.model, pick.trap.id);
    saveUserModel(this.model);

    showTyping();
    await delay(randomTypingDelayMs(this.model));
    hideTyping();

    const reply = await fetchBotReply({
      messages: [],
      userModel: this.model,
      trapGoal: "Greet the user warmly and ask how you can help with their account.",
      trapId: "normalize",
      digMode: this.model.truthMode,
    });

    await this.deliverBotMessage(reply || getOpeningTemplate(), pick);
    this.busy = false;
    setChatInputEnabled(true);
  }

  private async handleUserMessage(text: string): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    setChatInputEnabled(false);
    clearQuickReplies();

    const latency = Date.now() - this.lastUserMessageAt;
    this.lastUserMessageAt = Date.now();

    const dig = checkDigMessage(text, this.model);
    this.model = dig.model;
    if (dig.uiGlitch) flashUiGlitch();
    this.pendingDigMode = dig.digMode || this.model.truthMode;

    const displayText = redactSecrets(text);
    appendMessage("user", displayText);
    this.messages.push({ role: "user", content: text });
    this.model = updateUserModel(this.model, text, latency);

    await this.botTurn();
    this.busy = false;
    setChatInputEnabled(true);
  }

  private async botTurn(): Promise<void> {
    const pick = pickTrap(this.model);
    this.model = recordTrapUsed(this.model, pick.trap.id);
    saveUserModel(this.model);

    if (pick.showConsentChip) {
      const agreed = await openTermsDialog();
      if (!agreed) {
        await this.deliverBotMessage(
          "No problem — we can stay on general questions. What would you like to know?",
          pick
        );
        return;
      }
      this.model.complianceScore = Math.min(10, this.model.complianceScore + 2);
      saveUserModel(this.model);
    }

    const stuck = shouldStuckTyping(this.model);
    const typingMs = stuck ? 10000 : randomTypingDelayMs(this.model);

    showTyping();
    await delay(typingMs);
    hideTyping();

    if (stuck) {
      await this.deliverBotMessage(
        "Sorry — connection was unstable for a moment. I'm back. Where were we?",
        pick
      );
      return;
    }

    const reply = await fetchBotReply({
      messages: this.messages,
      userModel: this.model,
      trapGoal: pick.trap.goal,
      trapId: pick.trap.id,
      digMode: this.pendingDigMode,
    });
    this.pendingDigMode = false;

    await this.deliverBotMessage(reply, pick);
  }

  private async deliverBotMessage(
    text: string,
    pick: ReturnType<typeof pickTrap>
  ): Promise<void> {
    const gag = maybeAutocorrectGag(text, this.model);
    if (gag?.show) {
      appendMessage("bot", gag.wrong, "correction");
      await delay(600);
    }

    if (shouldMicroGlitch(this.model)) {
      appendMessage("bot", text);
      await delay(80);
      const msgs = document.querySelectorAll(".message.bot");
      const last = msgs[msgs.length - 1] as HTMLElement;
      last.textContent = text.slice(0, 12) + "…";
      await delay(120);
      last.textContent = text;
    } else {
      appendMessage("bot", text);
    }

    this.messages.push({ role: "assistant", content: text });

    if (pick.showCountdown) {
      setCountdownVisible(true);
      this.stopCountdown?.();
      this.stopCountdown = startCountdown(299);
    }

    const trapChipIndex =
      pick.trap.id === "logic_mislabel" ? 0 : undefined;

    setQuickReplies(
      pick.quickReplies,
      (label) => void this.handleUserMessage(label),
      trapChipIndex
    );

    if (this.model.truthMode && this.model.turnCount % 5 === 0) {
      document.title = "Support Assistant — still here";
    }
  }
}
