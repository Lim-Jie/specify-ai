import { DEFAULT_LABELS, FEEDBACK_ADDED_EVENT } from "@fasterfixes/core";
import { createPictureViewer } from "@fasterfixes/widget/internal";
import type { PastConversation } from "@workspace/voice-protocol";

import { withoutToken } from "../page-url.js";
import { clearSession, readSession, writeSession } from "../session-store.js";
import type { StoredSession, TranscriptLine } from "../session-store.js";
import type { Voice, VoiceInput } from "../start.js";
import { createElement } from "../dom.js";
import { createChangeQuestion } from "./change-question.js";
import { createDrafts } from "./drafts.js";
import type { Draft } from "./drafts.js";
import { createElementRefs } from "./element-refs.js";
import { createConversationLog } from "./conversation-log.js";
import { createCommentSender } from "./feedback.js";
import type { CommentSubject } from "./feedback.js";
import { createHighlight } from "./highlight.js";
import type { Highlight } from "./highlight.js";
import { createLevels } from "./levels.js";
import type { Meter } from "./levels.js";
import { startAddress } from "./link-guard.js";
import { createOrb, ORB_PALETTES } from "./orb.js";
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
import { voiceCss } from "./styles.js";
import { toMessages } from "./transcript.js";
import { createTryOut } from "./try-out.js";
import type { TryOut } from "./try-out.js";
import { createSpectateButton } from "./spectate-button.js";
import { createView } from "./view.js";
import type { View } from "./view.js";

/** Quieter than this is the room, not a voice. */
const VOICE_LEVEL = 0.2;
/** The assistant's own voice moves its face the most. */
const USER_SWELL = 0.3;
/** A silence shorter than this is a pause between words. */
const SPEECH_PAUSE_MS = 700;
/** Longer than this is work, not a pause between sentences. */
const SILENCE_MS = 1200;
/** How much the orb moves while nobody is heard. */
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

type Stage = { view: View; highlight: Highlight; tryOut: TryOut };

const styled = new WeakSet<ShadowRoot>();

/** Opens the panel and starts or rejoins the conversation of this tab. */
export function startVoice({
  shadow,
  addStyles,
  launcher,
  position,
  projectId,
  apiOrigin,
  reviewerToken,
  reviewerName,
  isPictureFocused,
  isAutoSpectating,
  onEnd,
}: VoiceInput): Voice {
  if (!styled.has(shadow)) {
    styled.add(shadow);
    addStyles(voiceCss(position));
  }

  const api = createSessionApi({ apiOrigin, projectId, reviewerToken });
  const levels = createLevels();
  const refs = createElementRefs();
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
  let isSpectating = false;
  let reconnects = 0;
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  let steadyTimer: ReturnType<typeof setTimeout> | undefined;
  // Each start and each end makes the work of the previous one void.
  let attempt = 0;
  let destroyed = false;
  let noteCount = 0;
  const meters: Partial<Record<"user" | "assistant", Meter>> = {};
  const listening = new AbortController();
  const outbox: string[] = [];
  let isOffline = false;

  // Rejoined after a page load, measuring the sound needs a press to start,
  // which may land anywhere on the page.
  for (const type of ["pointerdown", "keydown"]) {
    window.addEventListener(type, () => levels.resume(), {
      capture: true,
      signal: listening.signal,
    });
  }

  function save() {
    if (session.conversationId && !destroyed) writeSession(session);
  }

  const panel = createPanel({
    onCollapse: () => setOpen(false),
    onInterrupt: () => room?.interrupt(),
    onMute: toggleMute,
    onSpectate: () => setSpectating(!isSpectating),
    onLog: () => setLogOpen(true),
    onEnd: () => void end(),
  });
  const log = createConversationLog(position, reviewerName, {
    onClose() {
      setLogOpen(false);
      panel.focusLog();
    },
    onRestart: () => void restart(),
    listPast: () => api.listPast(),
    onContinue: goOnWith,
    onSend(text) {
      addLine({ id: `typed-${Date.now()}`, role: "user", text });
      if (room) {
        room.sendText(text);
        return;
      }
      outbox.push(text);
      if (isOffline) void connect();
    },
  });
  // One face, in the panel or on the button.
  const orb = createOrb({ palette: ORB_PALETTES.blue });

  const sendComment = createCommentSender({
    projectId,
    apiOrigin,
    reviewerToken,
    conversationId: () => session.conversationId,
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
      setSpectating(true);
      stage?.highlight.goBack();
    },
    onEnlarge: (pictures, index) => viewer.open(pictures, index),
    isCovered: () => viewer.isOpen,
  });
  const dock = createElement("div", { className: "dock" }, [
    question.row,
    panel.element,
  ]);
  const spectateButton = createSpectateButton({
    cover: dock,
    onPress: () => setSpectating(true),
  });

  function addLine(line: TranscriptLine) {
    const now = Date.now();
    const known = session.lines.find(({ id }) => id === line.id);
    if (known) Object.assign(known, line, { until: now });
    else session.lines.push({ ...line, at: now, until: now });
    const messages = toMessages(session.lines);
    log.render(messages);
    const newest = messages.at(-1);
    if (newest && line.role !== "note") panel.setCaption(newest);
    save();
  }

  function setLogOpen(open: boolean) {
    log.setOpen(open);
    // Wherever the User is, the change that waits for a yes is in reach.
    (open ? log.changeSlot : dock).prepend(question.row);
  }

  function addNote(text: string) {
    noteCount += 1;
    addLine({ id: `note-${Date.now()}-${noteCount}`, role: "note", text });
  }

  function showDraft(draft: Draft<CommentSubject>) {
    question.render(draft);
    if (draft.status === "saved" || draft.status === "discarded") {
      stage?.highlight.clear();
      stage?.tryOut.clear();
    }
    if (draft.status !== "saved") return;
    addNote("Change sent.");
    window.dispatchEvent(new Event(FEEDBACK_ADDED_EVENT));
  }

  function setOpen(open: boolean) {
    const hadFocus = panel.element.contains(shadow.activeElement);
    session.open = open;
    if (!open) setLogOpen(false);
    panel.setOpen(open);
    launcher.setExpanded(open);
    (open ? panel.face : launcher.slot).append(orb.element);
    launcher.setLive(!open);
    if (!open && hadFocus) launcher.focus();
    save();
  }

  function setSpectating(spectating: boolean) {
    stage?.view.setSpectating(spectating);
    isSpectating = stage?.view.isSpectating ?? false;
    panel.setSpectating(isSpectating);
    // It would lie over what there is to see.
    if (isSpectating) setLogOpen(false);
    showEditing();
  }

  /** Offers the Spectator view while there is a live edit to see in it. */
  function showEditing() {
    const isEditing =
      stage?.view.mode === "own_view" &&
      (isDeveloperBusy || stage.tryOut.isOnShow);
    if (isEditing && !isSpectating) {
      spectateButton.show(stage?.tryOut.spot ?? null);
    } else {
      spectateButton.hide();
    }
  }

  function setDeveloperBusy(busy: boolean) {
    if (busy === isDeveloperBusy) return;
    isDeveloperBusy = busy;
    if (busy && isAutoSpectating()) setSpectating(true);
    else showEditing();
  }

  function toggleMute() {
    session.muted = microphone === "on";
    void room?.setMuted(session.muted);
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
    orb.setLevel({
      motion: Math.max(assistant, user, RESTING_MOTION[roomState]),
      size: Math.max(assistant, user * USER_SWELL, pulse),
    });
    drawing = requestAnimationFrame(followVoices);
  }

  /** The assistant's copy of the site, made once per conversation and page. */
  function openStage(): Stage {
    if (stage) return stage;
    const view = createView({
      container: shadow,
      url: session.aiUrl ?? startAddress(withoutToken(window.location.href)),
      refs,
      onPage(url) {
        session.aiUrl = url;
        save();
      },
      onLeave: () => setSpectating(false),
    });
    const highlight = createHighlight(shadow, view);
    const tryOut = createTryOut({
      container: shadow,
      view,
      refs,
      highlight,
      drafts,
      isPictureFocused,
      onChange: showEditing,
      onWithdrawn: (draftId) =>
        room?.tellDecision({ draftId, decision: "discarded" }),
    });
    stage = { view, highlight, tryOut };
    void view.ready.then(() => {
      if (destroyed || view.mode === "own_view") return;
      setSpectating(false);
      panel.setSpectatingOffered(false);
      panel.setNotice("view", {
        text: "This site cannot be opened twice, so the assistant works on this page.",
      });
    });
    return stage;
  }

  function closeStage() {
    setSpectating(false);
    stage?.tryOut.destroy();
    stage?.highlight.destroy();
    stage?.view.destroy();
    stage = null;
    isDeveloperBusy = false;
    showEditing();
    session.aiUrl = null;
    panel.setSpectatingOffered(true);
    panel.setNotice("view", null);
  }

  function offerReconnect(text: string, canRetry = true) {
    showState("offline");
    panel.setNotice("connection", {
      text,
      action: canRetry
        ? {
            icon: "retry",
            label: "Try again",
            run() {
              reconnects = 0;
              void connect();
            },
          }
        : undefined,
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
    isOffline = false;
    clearTimeout(reconnectTimer);
    panel.setNotice("connection", null);
    showState("connecting");
    void room?.leave();
    room = null;
    try {
      const started = await api.start({
        pageUrl: withoutToken(window.location.href),
        ...(session.conversationId && {
          conversationId: session.conversationId,
        }),
      });
      if (isOver()) return;
      session.conversationId = started.conversationId;
      save();

      const { view, highlight, tryOut } = openStage();
      const joined = await joinRoom({
        serverUrl: started.serverUrl,
        token: started.token,
        container: shadow,
        outbox,
        calls: createPageRpc(
          createPageHandlers({
            view,
            refs,
            highlight,
            drafts,
            tryOut,
          }),
        ),
        onState: (state) => !isOver() && showState(state),
        onDeveloper: (busy) => !isOver() && setDeveloperBusy(busy),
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
          if (absent) {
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
          if (reason === "replaced") offerReconnect(CLOSE_NOTICES[reason]);
          else reconnect(CLOSE_NOTICES[reason]);
        },
      });
      if (isOver()) {
        void joined.leave();
        return;
      }
      room = joined;
      await joined.setMuted(session.muted);
    } catch (error) {
      if (isOver()) return;
      dropRoom();
      if (error instanceof SessionRefused) {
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
    clearTimeout(reconnectTimer);
    clearTimeout(steadyTimer);
    void room?.leave({ end: true });
    room = null;
    if (conversationId) void api.end(conversationId);
    listenTo("user", null);
    listenTo("assistant", null);
    question.hide();
    closeStage();
    clearSession();
    session.conversationId = "";
    session.lines = [];
    outbox.length = 0;
  }

  async function restart() {
    leaveConversation();
    log.render([]);
    panel.setCaption(null);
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
    panel.setCaption(null);
    void connect();
  }

  function unmount() {
    destroyed = true;
    cancelAnimationFrame(drawing);
    clearTimeout(reconnectTimer);
    clearTimeout(steadyTimer);
    orb.destroy();
    listening.abort();
    levels.close();
    question.destroy();
    viewer.close();
    viewer.element.remove();
    spectateButton.destroy();
    panel.destroy();
    dock.remove();
    log.destroy();
    launcher.setLive(false);
    launcher.setExpanded(false);
  }

  function end() {
    leaveConversation();
    unmount();
    launcher.focus();
    onEnd();
  }

  shadow.append(
    spectateButton.element,
    dock,
    log.backdrop,
    log.element,
    question.sheet.backdrop,
    question.sheet.element,
    viewer.element,
  );
  for (const line of session.lines) line.live = false;
  log.render(toMessages(session.lines));
  setOpen(session.open);
  if (!stored) panel.focus();
  followVoices();
  void connect();

  return {
    togglePanel() {
      setOpen(!session.open);
      if (session.open) panel.focus();
    },
    destroy() {
      attempt += 1;
      // Said before leaving: what is stored brings the conversation back.
      save();
      unmount();
      void room?.leave();
      listenTo("user", null);
      listenTo("assistant", null);
      closeStage();
    },
  };
}
