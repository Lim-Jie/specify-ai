import {
  createButton,
  createElement,
  createIconButton,
  setIcon,
} from "../dom.js";
import { createConnectionBars } from "./connection-bars.js";
import type { ConnectionReading } from "./connection-status.js";
import { createCrew } from "./crew.js";
import type { CrewMember } from "./crew.js";
import { nameMicShortcut } from "./mic-shortcut.js";
import { createPanelTranscript } from "./panel-transcript.js";
import type { MicrophoneState, VoiceState } from "./room.js";
import { createWindowDot } from "./window-dots.js";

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
const NOTICE_ORDER = [
  "network",
  "connection",
  "sound",
  "microphone",
  "view",
] as const;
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

/** Long enough to read it, next to what else has just changed. */
const HINT_MS = 6000;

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
  const noticeText = createElement("span");
  const noticeLine = createElement(
    "span",
    { className: "notice", attributes: { role: "status", hidden: "" } },
    [noticeText],
  );
  const notices = new Map<NoticeKey, Notice>();
  let noticeAction: Notice["action"];

  const bars = createConnectionBars();
  const mute = createIconButton("microphone", "Mute", actions.onMute);
  const shortcut = nameMicShortcut();
  mute.setAttribute("aria-keyshortcuts", shortcut.aria);
  // Not read out: the button names its shortcut itself, and always.
  const hint = createElement("span", {
    className: "mic-hint",
    text: `${shortcut.text} mutes and unmutes.`,
    attributes: { "aria-hidden": "true", hidden: "" },
  });
  let hintTimer: ReturnType<typeof setTimeout> | undefined;
  const expand = createWindowDot("expand", "Open the chat", actions.onLog);

  const crew = createCrew();
  const name = createElement("strong", { text: crew.activeName });
  /** For the change that waits for an answer. */
  const changeSlot = createElement("div", { className: "panel-change" });

  const talk = createElement("div", { className: "talk" }, [
    createElement("div", { className: "who" }, [name, state]),
    bars.element,
    mute,
    createIconButton("hangUp", "End the conversation", actions.onEnd, "end"),
    hint,
  ]);
  const element = createElement(
    "section",
    { className: "panel", attributes: { "aria-label": "Assistant" } },
    [
      // Who waits, and under them who is at work, next to its name.
      createElement("div", { className: "panel-side" }, [
        createElement("div", { className: "window-dots" }, [
          createWindowDot("close", "Close and end", actions.onEnd),
          createWindowDot("minimise", "Hide the assistant", actions.onCollapse),
          expand,
        ]),
        crew.element,
        createElement("div", { className: "stage" }, [face]),
      ]),
      createElement("div", { className: "panel-main" }, [
        transcript.handle,
        changeSlot,
        transcript.element,
        noticeLine,
        talk,
      ]),
    ],
  );

  let current: VoiceState = "connecting";
  let microphone: MicrophoneState | null = null;
  let isAudible = false;
  let isCut = false;
  let isStopped = false;
  let atWork: CrewMember | null = null;
  function heardState() {
    // Known here before the room notices, which goes on "listening" until then.
    if (isCut && current !== "offline") return "reconnecting";
    // The assistant's own state changes before its last words have been heard.
    return isAudible ? "speaking" : current;
  }

  element.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (heardState() === "speaking") actions.onInterrupt();
    else actions.onCollapse();
  });

  function showState() {
    const shown = heardState();
    const word =
      atWork && !isCut ? WORK_WORDS[atWork] : stateWord(shown, microphone);
    if (state.textContent !== word) state.textContent = word;
    bars.setLive(!isStopped && shown !== "reconnecting" && shown !== "offline");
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
    focusLog: () => expand.focus(),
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
    /** Whether a click could land on the button: it is shown, and uncovered. */
    isMuteInReach() {
      const { left, top, width, height } = mute.getBoundingClientRect();
      const root = mute.getRootNode() as ShadowRoot;
      return mute.contains(
        root.elementFromPoint(left + width / 2, top + height / 2),
      );
    },
    /** Shows the microphone's shortcut for a moment. */
    hintShortcut() {
      clearTimeout(hintTimer);
      hint.hidden = false;
      hintTimer = setTimeout(() => {
        hint.hidden = true;
      }, HINT_MS);
    },
    setConnection(reading: ConnectionReading) {
      isCut = reading.level === "lost";
      isStopped = reading.isStopped;
      bars.show(reading);
      showState();
    },
    setNotice(key: NoticeKey, notice: Notice | null) {
      if (notice) notices.set(key, notice);
      else if (!notices.delete(key)) return;
      const first = NOTICE_ORDER.find((one) => notices.has(one));
      const shown = first && notices.get(first);
      // It says why, for the one under it that can try again.
      const action =
        first === "network" ? notices.get("connection")?.action : shown?.action;
      const text = shown?.text ?? "";
      noticeLine.hidden = !shown;
      // Only what changed is written, or the same line is read aloud again.
      if (noticeText.textContent !== text) noticeText.textContent = text;
      if (action !== noticeAction) {
        noticeAction = action;
        noticeText.nextSibling?.remove();
        if (action) {
          noticeLine.append(
            createIconButton(action.icon, action.label, action.run),
          );
        }
      }
      showState();
    },
    showTranscript: transcript.render,
    destroy() {
      clearTimeout(hintTimer);
      transcript.destroy();
      crew.destroy();
      element.remove();
    },
  };
}
