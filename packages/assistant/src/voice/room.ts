import {
  AGENT_RPC,
  AGENT_STATE_ATTRIBUTE,
  ANSWER_TIME_ATTRIBUTE,
  CHATGPT_PLAN_ATTRIBUTE,
  AnswerTimeSchema,
  CHAT_TOPIC,
  DEVELOPER_BUSY_ATTRIBUTE,
  MODEL_ATTRIBUTE,
  TRANSCRIPTION_TOPIC,
} from "@workspace/voice-protocol";
import type { AnswerTime } from "@workspace/voice-protocol";
import {
  DisconnectReason,
  Room,
  RoomEvent,
  setLogLevel,
  Track,
  TrackEvent,
} from "livekit-client";
import type {
  LocalTrackPublication,
  Participant,
  RemoteParticipant,
  RemoteTrack,
  TextStreamReader,
} from "livekit-client";

import type { TranscriptLine } from "../session-store.js";
import type { RoomConnection } from "./connection-status.js";
import type { createPageRpc } from "./page-rpc.js";

export type VoiceState =
  | "connecting"
  | "listening"
  | "thinking"
  | "speaking"
  | "reconnecting"
  | "offline";

export type MicrophoneState = "on" | "muted" | "refused";

export type CloseReason = "lost" | "replaced" | "ended";

type RoomInput = {
  serverUrl: string;
  token: string;
  container: ShadowRoot;
  calls: ReturnType<typeof createPageRpc>;
  onState: (state: VoiceState) => void;
  onConnection: (connection: RoomConnection) => void;
  /** Whether the Developer is at work for the assistant. */
  onDeveloper: (busy: boolean) => void;
  /** How long the assistant took for its last answer, told more than once. */
  onAnswerTime: (time: AnswerTime) => void;
  /** Whether it runs on a ChatGPT plan. */
  onChatGptPlan: (isUsed: boolean) => void;
  /** Comes again with the same id while the words are being said. */
  onLine: (line: TranscriptLine) => void;
  onMicrophone: (state: MicrophoneState) => void;
  onAudioBlocked: (blocked: boolean) => void;
  onTrack: (role: "user" | "assistant", track: MediaStreamTrack | null) => void;
  /** The assistant did not come, or came and left. */
  onAbsence: (absent: boolean) => void;
  onClose: (reason: CloseReason) => void;
  outbox: Outbox;
};

/** What the User typed and the assistant does not have yet. */
export type Outbox = {
  /** The oldest first. */
  list: () => readonly Pick<TranscriptLine, "id" | "text">[];
  sent: (id: string) => void;
};

export type VoiceRoom = {
  setMuted: (muted: boolean) => Promise<void>;
  /** Sends what is in the outbox, as soon as the assistant listens. */
  sendTyped: () => void;
  startAudio: () => Promise<void>;
  /** The next answer comes from this model. */
  setModel: (model: string) => void;
  interrupt: () => void;
  tellDecision: (decision: {
    draftId: string;
    decision: "saved" | "discarded" | "lost";
    feedbackId?: string;
  }) => void;
  /** Leaves; with `end`, tells the assistant to leave too. */
  leave: (options?: { end: boolean }) => Promise<void>;
};

const AGENT_JOIN_TIMEOUT_MS = 25_000;
const END_CALL_TIMEOUT_MS = 8000;
const RESEND_AFTER_MS = 5000;

const STATES: Partial<Record<string, VoiceState>> = {
  idle: "listening",
  listening: "listening",
  thinking: "thinking",
  speaking: "speaking",
};

function readAnswerTime(attribute: string | undefined) {
  if (!attribute) return null;
  try {
    return AnswerTimeSchema.safeParse(JSON.parse(attribute)).data ?? null;
  } catch {
    return null;
  }
}

/** Joins the conversation's LiveKit room. Rejects when it cannot. */
export async function joinRoom({
  serverUrl,
  token,
  container,
  calls,
  onState,
  onConnection,
  onDeveloper,
  onAnswerTime,
  onChatGptPlan,
  onLine,
  onMicrophone,
  onAudioBlocked,
  onTrack,
  onAbsence,
  onClose,
  outbox,
}: RoomInput): Promise<VoiceRoom> {
  // It reports each ordinary hang-up as errors, which the site's own error
  // tools would pick up. The failures that matter are warned of here.
  setLogLevel("silent");
  // LiveKit would also leave on `beforeunload`, which a link that downloads a
  // file sets off too, while the page stays.
  const room = new Room({ disconnectOnPageLeave: false });
  let leaving = false;
  /** What was asked last, which `switching` catches up with. */
  let wantsMuted = true;
  let switching = Promise.resolve();
  let reconnecting = false;
  const settled = new Set<string>();
  /** On their way, so that none goes twice. */
  const sending = new Set<string>();
  let absenceTimer: ReturnType<typeof setTimeout> | undefined;

  const findAgent = () =>
    [...room.remoteParticipants.values()].find((one) => one.isAgent);

  function waitForAgent() {
    clearTimeout(absenceTimer);
    absenceTimer = setTimeout(() => onAbsence(true), AGENT_JOIN_TIMEOUT_MS);
  }

  const readAgentState = () =>
    STATES[findAgent()?.attributes[AGENT_STATE_ATTRIBUTE] ?? ""];

  async function send({ id, text }: { id: string; text: string }) {
    if (sending.has(id)) return;
    sending.add(id);
    try {
      await room.localParticipant.sendText(text, { topic: CHAT_TOPIC });
      outbox.sent(id);
    } catch (error) {
      console.warn("[specify] the message is not sent yet:", error);
      // The assistant may say nothing more that would send it again.
      setTimeout(sendTyped, RESEND_AFTER_MS);
    } finally {
      sending.delete(id);
    }
  }

  function sendTyped() {
    // Only once the assistant has a state is its handler for them in place.
    if (reconnecting || !readAgentState()) return;
    for (const message of outbox.list()) void send(message);
  }

  function refreshState() {
    const attributes = findAgent()?.attributes ?? {};
    onDeveloper(attributes[DEVELOPER_BUSY_ATTRIBUTE] === "true");
    const answerTime = readAnswerTime(attributes[ANSWER_TIME_ATTRIBUTE]);
    if (answerTime) onAnswerTime(answerTime);
    onChatGptPlan(attributes[CHATGPT_PLAN_ATTRIBUTE] === "true");
    if (reconnecting) {
      onState("reconnecting");
      return;
    }
    const state = readAgentState();
    onState(state ?? "connecting");
    if (!state) return;
    clearTimeout(absenceTimer);
    onAbsence(false);
    sendTyped();
  }

  function reportConnection() {
    onConnection({
      state: room.state,
      own: room.localParticipant.connectionQuality,
      assistant: findAgent()?.connectionQuality ?? "unknown",
    });
  }

  async function readTranscript(
    reader: TextStreamReader,
    { identity }: { identity: string },
  ) {
    const role =
      identity === room.localParticipant.identity ? "user" : "assistant";
    const { attributes } = reader.info;
    const id = attributes?.["lk.segment_id"] ?? reader.info.id;
    const live =
      role === "user" && attributes?.["lk.transcription_final"] === "false";
    let text = "";
    // The User's words come whole again at each update, the assistant's word
    // by word in one stream; both read as "the text of this stream so far".
    for await (const chunk of reader) {
      text += chunk;
      // A late update must not undo the final words.
      if (live && settled.has(id)) return;
      if (!live) settled.add(id);
      onLine({ id, role, text: text.trim(), live });
    }
  }

  function playTrack(track: RemoteTrack) {
    if (track.kind !== Track.Kind.Audio) return;
    container.appendChild(track.attach());
    onTrack("assistant", track.mediaStreamTrack);
  }

  /**
   * `setMicrophoneEnabled` announces the track before the browser is asked, and
   * a refusal then leaves an uncaught error on the site's page.
   */
  async function publishMicrophone() {
    const [track] = await room.localParticipant.createTracks({ audio: true });
    if (!track) return;
    try {
      if (leaving) throw new Error("The conversation was left meanwhile.");
      // Muted while the browser was still asking.
      if (wantsMuted) await track.mute();
      await room.localParticipant.publishTrack(track);
    } catch (error) {
      track.stop();
      throw error;
    }
  }

  const findMicrophone = () =>
    room.localParticipant.getTrackPublication(Track.Source.Microphone);

  /**
   * Muted, the microphone sends nothing but stays open. Opening and closing it
   * starts and stops the echo canceller, for which Chrome restarts all sound of
   * the page, and a headset changes its mode: both cut into the assistant's
   * voice.
   */
  async function switchMicrophone() {
    try {
      // Muted from the start: the browser is not asked until it is needed.
      if (!wantsMuted && !findMicrophone()) await publishMicrophone();
      if (!wantsMuted) await findMicrophone()?.resumeUpstream();
      // Read only now: it may have been muted during the steps above, and the
      // next one lets sound out.
      const muted = wantsMuted;
      await room.localParticipant.setMicrophoneEnabled(!muted);
      if (muted) await findMicrophone()?.pauseUpstream();
      if (muted === wantsMuted) onMicrophone(muted ? "muted" : "on");
    } catch (error) {
      console.warn("[specify] the microphone is not available:", error);
      onMicrophone("refused");
    }
  }

  function reportLocalTrack(publication: LocalTrackPublication) {
    if (publication.source !== Track.Source.Microphone) return;
    const report = () =>
      onTrack("user", publication.track?.mediaStreamTrack ?? null);
    // Another microphone was plugged in or chosen.
    publication.track?.on(TrackEvent.Restarted, report);
    report();
  }

  async function callAgent(method: string, params: object) {
    const agent = findAgent();
    if (!agent) return;
    await room.localParticipant
      .performRpc({
        destinationIdentity: agent.identity,
        method,
        payload: JSON.stringify(params),
      })
      .catch((error: unknown) => {
        // Ending closes the room, often before the answer is back.
        if (leaving) return;
        console.warn(`[specify] ${method} was not answered:`, error);
      });
  }

  function leavePage() {
    leaving = true;
    void room.disconnect();
    // Only a page that Back restores as it was left gets to see this.
    window.addEventListener("pageshow", () => onClose("lost"), { once: true });
  }

  function toCloseReason(reason?: DisconnectReason): CloseReason {
    if (reason === DisconnectReason.DUPLICATE_IDENTITY) return "replaced";
    return reason === DisconnectReason.ROOM_DELETED ? "ended" : "lost";
  }

  room
    .on(RoomEvent.TrackSubscribed, playTrack)
    .on(RoomEvent.TrackUnsubscribed, (track) => {
      track.detach().forEach((element) => element.remove());
      if (track.kind === Track.Kind.Audio) onTrack("assistant", null);
    })
    .on(RoomEvent.LocalTrackPublished, reportLocalTrack)
    .on(
      RoomEvent.ParticipantAttributesChanged,
      (_changed, one: Participant) => {
        if (one.isAgent) refreshState();
      },
    )
    .on(RoomEvent.ParticipantConnected, refreshState)
    .on(RoomEvent.ParticipantDisconnected, (one: RemoteParticipant) => {
      if (!one.isAgent || leaving) return;
      refreshState();
      onAbsence(true);
    })
    .on(RoomEvent.AudioPlaybackStatusChanged, () =>
      onAudioBlocked(!room.canPlaybackAudio),
    )
    .on(RoomEvent.ConnectionStateChanged, reportConnection)
    .on(RoomEvent.ConnectionQualityChanged, reportConnection)
    .on(RoomEvent.Reconnecting, () => {
      reconnecting = true;
      refreshState();
    })
    .on(RoomEvent.Reconnected, () => {
      reconnecting = false;
      refreshState();
    })
    .on(RoomEvent.Disconnected, (reason) => {
      window.removeEventListener("pagehide", leavePage);
      clearTimeout(absenceTimer);
      if (!leaving) onClose(toCloseReason(reason));
    });

  room.registerTextStreamHandler(TRANSCRIPTION_TOPIC, (reader, sender) => {
    readTranscript(reader, sender).catch(() => {
      // Cut off when the sender leaves mid-sentence; what came is shown
    });
  });
  for (const { method, answer } of calls) {
    room.registerRpcMethod(method, answer);
  }

  onState("connecting");
  await room.connect(serverUrl, token);
  window.addEventListener("pagehide", leavePage);
  waitForAgent();
  refreshState();

  return {
    setMuted(muted) {
      wantsMuted = muted;
      // Shown at once, so that the next press is the opposite of this one.
      if (muted) onMicrophone("muted");
      // One after the other: pressed twice while the browser asks, it is still
      // one microphone.
      switching = switching.then(switchMicrophone);
      return switching;
    },
    sendTyped,
    async startAudio() {
      await room.startAudio().catch(() => undefined);
      onAudioBlocked(!room.canPlaybackAudio);
    },
    setModel(model) {
      room.localParticipant
        .setAttributes({ [MODEL_ATTRIBUTE]: model })
        .catch((error: unknown) => {
          console.warn("[specify] the model was not switched:", error);
        });
    },
    interrupt: () => void callAgent(AGENT_RPC.interrupt.method, {}),
    tellDecision: (decision) =>
      void callAgent(AGENT_RPC.draftDecision.method, decision),
    async leave({ end } = { end: false }) {
      leaving = true;
      clearTimeout(absenceTimer);
      if (end) {
        await Promise.race([
          callAgent(AGENT_RPC.end.method, {}),
          new Promise((resolve) => setTimeout(resolve, END_CALL_TIMEOUT_MS)),
        ]);
      }
      await room.disconnect();
    },
  };
}
