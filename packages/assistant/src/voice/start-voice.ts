import {
  DEFAULT_LABELS,
  FEEDBACK_ADDED_EVENT,
  redactPageUrl,
  withoutAccessParam,
} from "@workspace/widget-core";
import { createPictureViewer } from "@workspace/widget/internal";
import { ModelIdSchema } from "@workspace/voice-protocol";
import type { PastConversation, VoiceModels } from "@workspace/voice-protocol";

import { clearSession, readSession, writeSession } from "../session-store.js";
import type { StoredSession, TranscriptLine } from "../session-store.js";
import type { AssistantInput } from "../start.js";
import { fetchVoiceModels } from "../voice-models.js";
import { createElement } from "../dom.js";
import { createChangeQuestion } from "./change-question.js";
import { createConnectionMonitor } from "./connection-status.js";
import { createDrafts } from "./drafts.js";
import type { Draft } from "./drafts.js";
import { createConversationLog } from "./conversation-log.js";
import { createCommentSender } from "./feedback.js";
import type { CommentSubject } from "./feedback.js";
import { createLevels } from "./levels.js";
import type { Meter } from "./levels.js";
import { startAddress } from "./link-guard.js";
import { createMicShortcut } from "./mic-shortcut.js";
import { createPageHandlers } from "./page-handlers.js";
import { createPageRpc } from "./page-rpc.js";
import { createPanel } from "./panel.js";
import { joinRoom } from "./room.js";
import type {
  CloseReason,
  MicrophoneState,
  VoiceRoom,
  VoiceState,
} from "./room.js";
import { createSessionApi, SessionRefused } from "./session-api.js";
import type { Spectator } from "./spectator.js";
import { toMessages } from "./transcript.js";
import { createTryOut } from "./try-out.js";
import type { TryOut } from "./try-out.js";

/** Quieter than this is the room, not a voice. */
const VOICE_LEVEL = 0.2;
/** The assistant's own voice moves its face the most. */
const USER_SWELL = 0.3;
/** A silence shorter than this is a pause between words. */
const SPEECH_PAUSE_MS = 700;
/** Longer than this is work, not a pause between sentences. */
const SILENCE_MS = 1200;
/** How much the ball moves while nobody is heard. */
const RESTING_MOTION: Record<VoiceState, number> = {
  connecting: 0.35,
  listening: 0.35,
  thinking: 0.6,
  speaking: 0.5,
  reconnecting: 0.35,
  offline: 0,
};
/** A service that starts again takes a few seconds. */
const RECONNECT_AFTER_MS = [2000, 5000, 15_000];
/** After this long the assistant was well, and the next loss is a new one. */
const STEADY_AFTER_MS = 30_000;

const CLOSE_NOTICES: Record<CloseReason, string> = {
  lost: "The connection was lost.",
  replaced: "This conversation continues in another tab.",
  ended: "The conversation has ended.",
};

type VoiceInput = AssistantInput & {
  /** Opens what was said before, and speaks once the User goes on with it. */
  startsWithChats: boolean;
  /** The copy of the site, opened on `url` when there is none yet. */
  openSpectator: (url: string) => Spectator;
  /** This conversation does not need the copy any more. */
  letGo: () => void;
  /** The conversation ended: the next press starts another one. */
  onEnd: () => void;
};

export type Voice = {
  togglePanel: () => void;
  showChats: () => void;
  /** Leaves the page without ending the conversation. */
  destroy: () => void;
};

type Stage = { spectator: Spectator; tryOut: TryOut; leave: () => void };

/** Opens the panel and starts or rejoins the conversation of this tab. */
export function startVoice({
  shadow,
  launcher,
  position,
  projectId,
  apiOrigin,
  reviewerToken,
  reviewerName,
  settings,
  startsWithChats,
  readDiagnosticTrail,
  openSpectator,
  letGo,
  onEnd,
}: VoiceInput): Voice {
  const api = createSessionApi({ apiOrigin, projectId, reviewerToken });
  const levels = createLevels();
  const stored = readSession(projectId);
  const session: StoredSession = stored ?? {
    projectId,
    conversationId: "",
    open: true,
    muted: false,
    aiUrl: null,
    lines: [],
  };

  let room: VoiceRoom | null = null;
  let stage: Stage | null = null;
  let microphone: MicrophoneState | null = null;
  let roomState: VoiceState = "connecting";
  let isDeveloperBusy = false;
  let reconnects = 0;
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  let steadyTimer: ReturnType<typeof setTimeout> | undefined;
  /** Goes on with a conversation that was given up while there was no network. */
  let retryOnline: (() => void) | undefined;
  // Each start and each end makes the work of the previous one void.
  let attempt = 0;
  let destroyed = false;
  let noteCount = 0;
  /** The assistant still takes this one of the page before to be on screen. */
  let lostDraftId = stored?.draftId;
  const meters: Partial<Record<"user" | "assistant", Meter>> = {};
  const listening = new AbortController();
  let offered: VoiceModels | null = null;
  let chosenModel = settings.current.model;
  // After a page load it is as the User left it.
  const wantsView = stored
    ? stored.watching === true
    : settings.current.spectate;
  // Until there is a conversation, as when only the earlier ones are read.
  let isOffline = true;
  let isTalking = false;

  // Rejoined after a page load, measuring the sound needs a press to start,
  // which may land anywhere on the page.
  for (const type of ["pointerdown", "keydown"]) {
    window.addEventListener(type, () => levels.resume(), {
      capture: true,
      signal: listening.signal,
    });
  }

  window.addEventListener("online", () => retryOnline?.(), {
    signal: listening.signal,
  });

  function save() {
    if (session.conversationId && !destroyed) writeSession(session);
  }

  const panel = createPanel(
    {
      userName: reviewerName,
      grows: position.startsWith("top") ? "down" : "up",
    },
    {
      onCollapse: () => setOpen(false),
      onInterrupt: () => room?.interrupt(),
      onMute: toggleMute,
      onLog: () => setLogOpen(true),
      onEnd: () => void end(),
    },
  );
  const onKey = createMicShortcut({
    isInReach: panel.isMuteInReach,
    onPress: toggleMute,
  });
  // On its way down, so that it comes before the site's own shortcuts.
  window.addEventListener("keydown", onKey, {
    capture: true,
    signal: listening.signal,
  });
  const connection = createConnectionMonitor((reading) => {
    panel.setConnection(reading);
    panel.setNotice(
      "network",
      reading.isStopped ? { text: reading.text } : null,
    );
  });
  const log = createConversationLog(position, reviewerName, {
    onModel: (model) =>
      settings.set({ model: model === offered?.defaultModel ? null : model }),
    onClose() {
      setLogOpen(false);
      if (isTalking) panel.focusLog();
      else end();
    },
    onRestart: () => void restart(),
    listPast: () => api.listPast(),
    onContinue: goOnWith,
    onSend(text) {
      addLine({ id: `typed-${Date.now()}`, role: "user", text, unsent: true });
      room?.sendTyped();
      // Nobody listens, and nobody is on the way.
      if (isOffline || roomState === "offline") void connect();
    },
  });

  const sendComment = createCommentSender({
    projectId,
    apiOrigin,
    reviewerToken,
    conversationId: () => session.conversationId,
    readDiagnosticTrail,
  });
  const drafts = createDrafts<CommentSubject>({
    save: sendComment,
    onChange: showDraft,
  });
  const viewer = createPictureViewer(document, DEFAULT_LABELS);
  const question = createChangeQuestion(position, {
    async onSend(draftId) {
      stage?.tryOut.settle();
      const feedbackId = await drafts.save(draftId);
      room?.tellDecision({ draftId, decision: "saved", feedbackId });
    },
    onDiscard(draftId) {
      drafts.discard(draftId);
      room?.tellDecision({ draftId, decision: "discarded" });
    },
    onOpen: () => setLogOpen(false),
    onShow() {
      stage?.spectator.turnOn();
      stage?.spectator.follow();
    },
    onEnlarge: (pictures, index) => viewer.open(pictures, index),
    isCovered: () => viewer.isOpen,
  });
  const dock = createElement("div", { className: "dock" }, [panel.element]);
  panel.changeSlot.append(question.row);

  // The choice is one, made in the conversation or in the settings of the menu.
  const unfollow = settings.follow(({ model }) => {
    if (model === chosenModel) return;
    chosenModel = model;
    switchModel();
  });

  function switchModel() {
    const model = chosenModel ?? offered?.defaultModel;
    if (!model) return;
    log.model.setCurrent(model);
    room?.setModel(model);
  }

  async function loadModels() {
    if (offered?.status === "ready") return;
    offered = await fetchVoiceModels({ apiOrigin, projectId, reviewerToken });
    log.model.setOffered(offered?.models ?? []);
  }

  function showMessages() {
    const messages = toMessages(session.lines);
    log.render(messages);
    panel.showTranscript(messages);
  }

  function addLine(line: TranscriptLine) {
    const now = Date.now();
    const known = session.lines.find(({ id }) => id === line.id);
    if (known) Object.assign(known, line, { until: now });
    else session.lines.push({ ...line, at: now, until: now });
    showMessages();
    save();
  }

  function markSent(id: string) {
    const line = session.lines.find((one) => one.id === id);
    if (line) line.unsent = false;
    save();
  }

  function setLogOpen(open: boolean) {
    log.setOpen(open);
    // Wherever the User is, the change that waits for a yes is in reach.
    (open ? log.changeSlot : panel.changeSlot).append(question.row);
  }

  function addNote(text: string) {
    noteCount += 1;
    addLine({ id: `note-${Date.now()}-${noteCount}`, role: "note", text });
  }

  function showDraft(draft: Draft<CommentSubject>) {
    const { current } = drafts;
    session.draftId = current?.status === "open" ? current.id : undefined;
    save();
    question.render(draft);
    if (draft.status === "saved" || draft.status === "discarded") {
      stage?.spectator.highlight.clear();
      stage?.tryOut.clear(draft.feedbackId);
    }
    if (draft.status !== "saved") return;
    addNote("Change sent.");
    window.dispatchEvent(new Event(FEEDBACK_ADDED_EVENT));
  }

  function setOpen(open: boolean) {
    const hadFocus = panel.element.contains(shadow.activeElement);
    session.open = open;
    isTalking = true;
    if (!open) setLogOpen(false);
    panel.setOpen(open);
    launcher.setExpanded(open);
    panel.crew.setStage(open ? panel.face : launcher.slot);
    launcher.setLive(!open);
    if (!open && hadFocus) launcher.focus();
    save();
  }

  function showSpectating(isSpectating: boolean) {
    session.watching = isSpectating;
    save();
    // It would lie over what there is to see.
    if (isSpectating) setLogOpen(false);
  }

  function setDeveloperBusy(busy: boolean) {
    if (busy === isDeveloperBusy) return;
    isDeveloperBusy = busy;
    stage?.spectator.setDeveloperBusy(busy);
    if (busy) stage?.spectator.turnOn();
    else stage?.tryOut.rest();
  }

  function toggleMute() {
    // What the button says, also before the microphone is there.
    session.muted = microphone !== "muted" && microphone !== "refused";
    if (room) void room.setMuted(session.muted);
    else showMicrophone(session.muted ? "muted" : "on");
    if (!session.hinted) panel.hintShortcut();
    session.hinted = true;
    save();
  }

  function showMicrophone(next: MicrophoneState) {
    microphone = next;
    panel.setMicrophone(next);
    panel.setNotice(
      "microphone",
      next === "refused"
        ? {
            text: "The microphone is off. You can type instead.",
            action: {
              icon: "log",
              label: "Type a message",
              run: () => setLogOpen(true),
            },
          }
        : null,
    );
  }

  function listenTo(
    role: "user" | "assistant",
    track: MediaStreamTrack | null,
  ) {
    meters[role]?.stop();
    meters[role] = track ? levels.listen(track) : undefined;
  }

  function showState(state: VoiceState) {
    roomState = state;
    connection.setRetrying(state !== "offline");
    panel.setState(state);
  }

  let drawing = 0;
  let heardAt = -Infinity;

  /** Who is at work without being heard, be it between two sentences. */
  function whoThinks(now: number) {
    if (isDeveloperBusy) return "developer";
    const isSilent = now - heardAt > SILENCE_MS;
    return roomState === "thinking" || (roomState === "speaking" && isSilent)
      ? "consultant"
      : null;
  }

  function followVoices() {
    const loudness = (role: "user" | "assistant") => {
      const level = meters[role]?.read() ?? 0;
      return level > VOICE_LEVEL ? level : 0;
    };
    const assistant = loudness("assistant");
    const user = microphone === "on" ? loudness("user") : 0;
    const now = performance.now();
    if (assistant) heardAt = now;
    const thinking = whoThinks(now);
    panel.setThinking(thinking);
    // A slow breath, while there is nothing to hear yet.
    const pulse = thinking ? 0.14 * (1 + Math.sin(now / 350)) : 0;
    panel.setAudible(now - heardAt < SPEECH_PAUSE_MS);
    panel.crew.setLevel({
      motion: Math.max(assistant, user, RESTING_MOTION[roomState]),
      size: Math.max(assistant, user * USER_SWELL, pulse),
    });
    drawing = requestAnimationFrame(followVoices);
  }

  /** The assistant's copy of the site, once per conversation and page. */
  function openStage(): Stage {
    if (stage) return stage;
    const spectator = openSpectator(
      session.aiUrl ?? startAddress(withoutAccessParam(window.location.href)),
    );
    const tryOut = createTryOut({
      container: shadow,
      spectator,
      drafts,
      isPictureFocused: () => settings.current.focus,
      onWithdrawn: (draftId) =>
        room?.tellDecision({ draftId, decision: "discarded" }),
    });
    const leave = spectator.follows({
      onPage(url) {
        session.aiUrl = url;
        save();
      },
      onToggle: showSpectating,
      onKey,
    });
    stage = { spectator, tryOut, leave };
    showSpectating(spectator.isOn);
    void spectator.ready.then(() => {
      if (destroyed || spectator.view.mode === "own_view") return;
      panel.setNotice("view", {
        text: "This site cannot be opened twice, so the assistant works on this page.",
      });
    });
    return stage;
  }

  function closeStage() {
    if (stage) {
      const { spectator, tryOut, leave } = stage;
      leave();
      spectator.highlight.clear();
      spectator.setDeveloperBusy(false);
      tryOut.clear();
      tryOut.destroy();
      letGo();
    }
    stage = null;
    isDeveloperBusy = false;
    session.aiUrl = null;
    panel.setNotice("view", null);
  }

  function offerReconnect(text: string, canRetry = true) {
    const run = () => {
      reconnects = 0;
      void connect();
    };
    showState("offline");
    if (canRetry && !navigator.onLine) retryOnline = run;
    panel.setNotice("connection", {
      text,
      action: canRetry ? { icon: "retry", label: "Try again", run } : undefined,
    });
  }

  /** Tries again by itself a few times, and then leaves it to the User. */
  function reconnect(text: string) {
    clearTimeout(steadyTimer);
    steadyTimer = undefined;
    clearTimeout(reconnectTimer);
    const wait = RECONNECT_AFTER_MS[reconnects];
    if (wait === undefined) {
      offerReconnect(text);
      return;
    }
    reconnects += 1;
    showState("reconnecting");
    reconnectTimer = setTimeout(() => void connect(), wait);
  }

  function dropRoom() {
    isOffline = true;
    setDeveloperBusy(false);
    room = null;
    listenTo("user", null);
    listenTo("assistant", null);
  }

  async function connect() {
    attempt += 1;
    const mine = attempt;
    const isOver = () => destroyed || mine !== attempt;
    if (!isTalking) setOpen(true);
    isOffline = false;
    retryOnline = undefined;
    clearTimeout(reconnectTimer);
    panel.setNotice("connection", null);
    showState("connecting");
    void room?.leave();
    room = null;
    void loadModels();
    const asked = chosenModel;
    try {
      const { data: model } = ModelIdSchema.safeParse(asked);
      const started = await api.start({
        pageUrl: redactPageUrl(window.location.href),
        ...(model && { model }),
        ...(session.conversationId && {
          conversationId: session.conversationId,
        }),
      });
      if (isOver()) return;
      connection.setAnswered(true);
      session.conversationId = started.conversationId;
      log.model.setCurrent(started.model);
      save();

      const isFirst = !stage;
      const { spectator, tryOut } = openStage();
      if (isFirst && wantsView) spectator.watch();
      const joined = await joinRoom({
        serverUrl: started.serverUrl,
        token: started.token,
        container: shadow,
        outbox: {
          list: () =>
            isOver() ? [] : session.lines.filter(({ unsent }) => unsent),
          sent: markSent,
        },
        calls: createPageRpc(createPageHandlers({ spectator, drafts, tryOut })),
        onState: (state) => !isOver() && showState(state),
        onConnection: (state) => !isOver() && connection.setRoom(state),
        onDeveloper: (busy) => !isOver() && setDeveloperBusy(busy),
        onAnswerTime: (time) => !isOver() && log.model.setTime(time),
        onChatGptPlan: (isUsed) => !isOver() && log.model.setPlan(isUsed),
        onLine: (line) => !isOver() && addLine(line),
        onMicrophone: (state) => !isOver() && showMicrophone(state),
        onTrack: (role, track) => listenTo(role, isOver() ? null : track),
        onAudioBlocked(blocked) {
          if (isOver()) return;
          panel.setNotice(
            "sound",
            blocked
              ? {
                  text: "The sound is off.",
                  action: {
                    icon: "sound",
                    label: "Turn on sound",
                    run: () => void room?.startAudio(),
                  },
                }
              : null,
          );
        },
        onAbsence(absent) {
          if (isOver()) return;
          connection.setAssistantGone(absent);
          if (absent) {
            // Nobody is left to finish the change, which has no way out.
            setDeveloperBusy(false);
            reconnect("The assistant is not here.");
            return;
          }
          // It may also come back by itself.
          clearTimeout(reconnectTimer);
          panel.setNotice("connection", null);
          steadyTimer ??= setTimeout(() => {
            reconnects = 0;
          }, STEADY_AFTER_MS);
        },
        onClose(reason) {
          if (isOver()) return;
          dropRoom();
          // Else the two tabs would take it from each other in turns.
          if (reason === "replaced") {
            connection.reset();
            offerReconnect(CLOSE_NOTICES[reason]);
          } else reconnect(CLOSE_NOTICES[reason]);
        },
      });
      if (isOver()) {
        void joined.leave();
        return;
      }
      room = joined;
      if (lostDraftId) {
        joined.tellDecision({ draftId: lostDraftId, decision: "lost" });
        lostDraftId = undefined;
      }
      if (chosenModel !== asked) switchModel();
      await joined.setMuted(session.muted);
    } catch (error) {
      if (isOver()) return;
      dropRoom();
      if (error instanceof SessionRefused) {
        // One failed request does not end what was already going: the network
        // or the dashboard may take a moment to come back.
        if (error.canRetry && session.conversationId) {
          connection.setAnswered(error.isAnswer);
          reconnect(error.message);
          return;
        }
        if (error.isAnswer) connection.reset();
        else connection.setAnswered(false);
        offerReconnect(error.message, error.canRetry);
        return;
      }
      console.warn("[specify] the conversation could not start:", error);
      reconnect("The assistant could not be reached.");
    }
  }

  /** Forgets the conversation here; the server is told on the way. */
  function leaveConversation() {
    const { conversationId } = session;
    attempt += 1;
    reconnects = 0;
    connection.reset();
    clearTimeout(reconnectTimer);
    clearTimeout(steadyTimer);
    void room?.leave({ end: true });
    room = null;
    if (conversationId) void api.end(conversationId);
    listenTo("user", null);
    listenTo("assistant", null);
    // Else what the next conversation tries would bring it back.
    const draft = drafts.current;
    if (draft?.status === "open") drafts.discard(draft.id);
    question.hide();
    closeStage();
    clearSession();
    session.conversationId = "";
    session.lines = [];
    session.hinted = false;
  }

  async function restart() {
    leaveConversation();
    showMessages();
    await connect();
  }

  /** Picks up an earlier conversation, with all that was said in it. */
  async function goOnWith({ id }: PastConversation) {
    const messages = await api.readPast(id);
    if (destroyed) return;
    leaveConversation();
    session.conversationId = id;
    session.lines = messages.map(({ at, ...message }) => {
      const time = Date.parse(at);
      return { ...message, at: time, until: time };
    });
    addNote("You continued this conversation.");
    void connect();
  }

  function unmount() {
    destroyed = true;
    unfollow();
    cancelAnimationFrame(drawing);
    clearTimeout(reconnectTimer);
    clearTimeout(steadyTimer);
    listening.abort();
    levels.close();
    connection.destroy();
    question.destroy();
    viewer.close();
    viewer.element.remove();
    panel.destroy();
    dock.remove();
    log.destroy();
    launcher.setLive(false);
    launcher.setExpanded(false);
  }

  function end() {
    setDeveloperBusy(false);
    stage?.spectator.turnOff();
    leaveConversation();
    unmount();
    launcher.focus();
    onEnd();
  }

  shadow.append(
    dock,
    log.backdrop,
    log.element,
    question.sheet.backdrop,
    question.sheet.element,
    viewer.element,
  );
  for (const line of session.lines) line.live = false;
  if (lostDraftId) {
    session.draftId = undefined;
    addNote("Change not sent. You left the page before accepting it.");
  }
  showMessages();
  if (startsWithChats && !stored) {
    panel.setOpen(false);
    setLogOpen(true);
  } else {
    setOpen(session.open);
    if (!stored) panel.focus();
    void connect();
  }
  followVoices();

  return {
    togglePanel() {
      setOpen(!session.open);
      if (session.open) panel.focus();
    },
    showChats: () => setLogOpen(true),
    destroy() {
      attempt += 1;
      // Each change was stored as it came. Storing now would undo what another
      // page did since, when the back button brings this one back.
      unmount();
      void room?.leave();
      listenTo("user", null);
      listenTo("assistant", null);
      closeStage();
    },
  };
}
