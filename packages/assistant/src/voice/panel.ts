import {
  createButton,
  createElement,
  createIconButton,
  setIcon,
} from "../dom.js";
import { createCrew } from "./crew.js";
import type { CrewMember } from "./crew.js";
import type { MicrophoneState, VoiceState } from "./room.js";
import type { Message } from "./transcript.js";

type PanelActions = {
  onCollapse: () => void;
  onInterrupt: () => void;
  onMute: () => void;
  onSpectate: () => void;
  onLog: () => void;
  onEnd: () => void;
};

type Notice = {
  text: string;
  action?: { icon: "retry" | "sound" | "log"; label: string; run: () => void };
};

/** The one that matters most is shown. */
const NOTICE_ORDER = ["connection", "sound", "microphone", "view"] as const;
export type NoticeKey = (typeof NOTICE_ORDER)[number];

const STATE_WORDS: Record<VoiceState, string> = {
  connecting: "Connecting",
  listening: "Listening",
  thinking: "Thinking",
  speaking: "Speaking",
  reconnecting: "Reconnecting",
  offline: "Not connected",
};
/** The orb shows the others. */
const WORDS_TO_READ = ["Connecting", "Reconnecting", "Muted"];
/** Long enough to read the end of a sentence. */
const CAPTION_STAYS_MS = 5000;

function stateWord(state: VoiceState, microphone: MicrophoneState | null) {
  // "Listening" would be untrue with the microphone off.
  if (state !== "listening" || microphone === "on") return STATE_WORDS[state];
  return microphone === "muted" ? "Muted" : "Ready";
}

/** The voice screen: the assistant's face, what is being said, three buttons. */
export function createPanel(actions: PanelActions) {
  /** Holds the assistant's face while the panel is open. */
  const face = createButton({ className: "face" }, actions.onInterrupt);
  // Nothing to announce here: it is said aloud, and the log holds it.
  const caption = createElement("p", {
    className: "caption",
    attributes: { "aria-hidden": "true" },
  });
  const words = createElement("span");
  caption.append(words);

  const state = createElement("span", {
    className: "state",
    attributes: { role: "status" },
  });
  const noticeLine = createElement("span", {
    className: "notice",
    attributes: { role: "status" },
  });
  const notices = new Map<NoticeKey, Notice>();

  const mute = createIconButton("microphone", "Mute", actions.onMute);
  const spectate = createIconButton(
    "spectate",
    "Spectate: watch the assistant's view",
    actions.onSpectate,
  );
  spectate.setAttribute("aria-pressed", "false");
  const log = createIconButton("log", "Show the conversation", actions.onLog);

  const crew = createCrew();

  const body = createElement("div", { className: "panel-body" }, [
    createElement("header", { className: "corner" }, [
      log,
      createIconButton("collapse", "Hide the panel", actions.onCollapse),
    ]),
    createElement("div", { className: "stage" }, [face]),
    caption,
    createElement("div", { className: "status" }, [state, noticeLine]),
    createElement("footer", { className: "controls" }, [
      mute,
      spectate,
      createIconButton("hangUp", "End", actions.onEnd, "danger"),
    ]),
  ]);
  const element = createElement(
    "section",
    { className: "panel", attributes: { "aria-label": "Assistant" } },
    [body, crew.element],
  );

  let current: VoiceState = "connecting";
  let microphone: MicrophoneState | null = null;
  let isAudible = false;
  let fading: ReturnType<typeof setTimeout> | undefined;
  // The assistant's own state changes before its last words have been heard.
  const heardState = () => (isAudible ? "speaking" : current);

  element.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (heardState() === "speaking") actions.onInterrupt();
    else actions.onCollapse();
  });

  /** The words stay while they are being answered or said. */
  function fadeLater() {
    clearTimeout(fading);
    if (["thinking", "speaking"].includes(heardState())) return;
    fading = setTimeout(() => caption.classList.add("faded"), CAPTION_STAYS_MS);
  }

  function showState() {
    const shown = heardState();
    const word = stateWord(shown, microphone);
    if (state.textContent !== word) state.textContent = word;
    state.classList.toggle(
      "unseen",
      notices.size > 0 || !WORDS_TO_READ.includes(word),
    );
    if (element.dataset.state !== shown) {
      element.dataset.state = shown;
      fadeLater();
    }
    const canStop = shown === "speaking";
    if (face.disabled !== canStop) return;
    face.disabled = !canStop;
    face.setAttribute(
      "aria-label",
      canStop ? "Stop the assistant speaking" : "Assistant",
    );
    face.title = canStop ? "Stop speaking" : "";
  }
  showState();

  return {
    element,
    face,
    setOpen(open: boolean) {
      element.hidden = !open;
    },
    focus: () => mute.focus(),
    focusLog: () => log.focus(),
    setState(next: VoiceState) {
      current = next;
      showState();
    },
    /** The one thinking right now, if any. */
    setThinking: (member: CrewMember | null) => crew.setThinking(member),
    /** Whether the assistant's voice is coming out right now. */
    setAudible(audible: boolean) {
      if (audible === isAudible) return;
      isAudible = audible;
      showState();
    },
    setMicrophone(next: MicrophoneState) {
      microphone = next;
      if (next === "on") setIcon(mute, "microphone", "Mute");
      else setIcon(mute, "microphoneOff", "Unmute");
      mute.classList.toggle("danger", next !== "on");
      showState();
    },
    setSpectating(spectating: boolean) {
      spectate.setAttribute("aria-pressed", String(spectating));
      element.toggleAttribute("data-spectating", spectating);
    },
    /** False where the site cannot be shown twice. */
    setSpectatingOffered(offered: boolean) {
      spectate.hidden = !offered;
    },
    setNotice(key: NoticeKey, notice: Notice | null) {
      if (notice) notices.set(key, notice);
      else if (!notices.delete(key)) return;
      const first = NOTICE_ORDER.find((one) => notices.has(one));
      const shown = first && notices.get(first);
      noticeLine.replaceChildren(
        ...(shown ? [createElement("span", { text: shown.text })] : []),
        ...(shown?.action
          ? [
              createIconButton(
                shown.action.icon,
                shown.action.label,
                shown.action.run,
              ),
            ]
          : []),
      );
      showState();
    },
    /** What is being said right now, or null for nothing. */
    setCaption(message: Message | null) {
      caption.classList.toggle("faded", !message);
      if (!message) return;
      if (words.textContent !== message.text) words.textContent = message.text;
      caption.dataset.role = message.role;
      words.classList.toggle("live", message.live);
      // Only the last lines fit, and those are the ones being said.
      caption.toggleAttribute(
        "data-full",
        caption.scrollHeight > caption.clientHeight + 1,
      );
      caption.scrollTop = caption.scrollHeight;
      fadeLater();
    },
    destroy() {
      clearTimeout(fading);
      crew.destroy();
      element.remove();
    },
  };
}
