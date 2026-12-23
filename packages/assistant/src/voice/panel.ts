import {
  createButton,
  createElement,
  createIconButton,
  setIcon,
} from "../dom.js";
import { createCrew } from "./crew.js";
import type { CrewMember } from "./crew.js";
import { createPanelTranscript } from "./panel-transcript.js";
import type { MicrophoneState, VoiceState } from "./room.js";

type PanelActions = {
  onCollapse: () => void;
  onInterrupt: () => void;
  onMute: () => void;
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
const WORK_WORDS: Record<CrewMember, string> = {
  consultant: "Thinking",
  developer: "Making the change",
};

function stateWord(state: VoiceState, microphone: MicrophoneState | null) {
  // "Listening" would be untrue with the microphone off.
  if (state !== "listening" || microphone === "on") return STATE_WORDS[state];
  return microphone === "muted" ? "Muted" : "Ready";
}

/**
 * The assistant in one bar: its face, how it is, and two buttons. Over them
 * stands what was said, under who is at work or the change that waits.
 */
export function createPanel(
  transcriptInput: Parameters<typeof createPanelTranscript>[0],
  actions: PanelActions,
) {
  /** Holds the assistant's face while the panel is open. */
  const face = createButton({ className: "face" }, actions.onInterrupt);
  const transcript = createPanelTranscript(transcriptInput);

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
  const log = createIconButton("log", "Show the conversation", actions.onLog);

  const crew = createCrew();
  const name = createElement("strong", { text: crew.activeName });
  /** For the change that waits for an answer. */
  const changeSlot = createElement("div", { className: "panel-change" });

  // Who waits stands over who is at work, with what is said beside them.
  const top = createElement("div", { className: "panel-top" }, [
    crew.element,
    transcript.element,
    createElement("div", { className: "panel-tools" }, [
      createIconButton("collapse", "Hide the assistant", actions.onCollapse),
      log,
    ]),
  ]);
  const talk = createElement("div", { className: "talk" }, [
    createElement("div", { className: "stage" }, [face]),
    createElement("div", { className: "who" }, [name, state]),
    mute,
    createIconButton("hangUp", "End the conversation", actions.onEnd, "end"),
  ]);
  const element = createElement(
    "section",
    { className: "panel", attributes: { "aria-label": "Assistant" } },
    [transcript.handle, changeSlot, top, noticeLine, talk],
  );

  let current: VoiceState = "connecting";
  let microphone: MicrophoneState | null = null;
  let isAudible = false;
  let atWork: CrewMember | null = null;
  // The assistant's own state changes before its last words have been heard.
  const heardState = () => (isAudible ? "speaking" : current);

  element.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (heardState() === "speaking") actions.onInterrupt();
    else actions.onCollapse();
  });

  function showState() {
    const shown = heardState();
    const word = atWork ? WORK_WORDS[atWork] : stateWord(shown, microphone);
    if (state.textContent !== word) state.textContent = word;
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
    crew,
    changeSlot,
    setOpen(open: boolean) {
      element.hidden = !open;
      if (open) transcript.pin();
    },
    focus: () => mute.focus(),
    focusLog: () => log.focus(),
    setState(next: VoiceState) {
      current = next;
      showState();
    },
    /** The one thinking right now, if any. */
    setThinking(member: CrewMember | null) {
      if (member === atWork) return;
      atWork = member;
      crew.setActive(member ?? "consultant");
      name.textContent = crew.activeName;
      showState();
    },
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
    showTranscript: transcript.render,
    destroy() {
      transcript.destroy();
      crew.destroy();
      element.remove();
    },
  };
}
