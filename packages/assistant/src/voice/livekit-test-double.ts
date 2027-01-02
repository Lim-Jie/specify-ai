import { AGENT_STATE_ATTRIBUTE, PAGE_RPC } from "@workspace/voice-protocol";
import type { PageRpcName, PageRpcParams } from "@workspace/voice-protocol";
import type { RoomOptions } from "livekit-client";

type Handler = (...args: unknown[]) => void;
type Answer = (call: {
  payload: string;
  responseTimeout: number;
}) => Promise<string>;

/** LiveKit's room, in the hands of a test. */
export class FakeRoom {
  /** Every room that was joined, the latest last. */
  static readonly joined: FakeRoom[] = [];
  /** Whether the assistant is in the room already when it is joined. */
  static isAttended = false;

  state = "connected";
  readonly canPlaybackAudio = true;
  readonly remoteParticipants = new Map<string, object>();
  /** What was typed and reached the assistant. */
  readonly received: string[] = [];
  /** What the assistant was told about a change on the screen. */
  readonly told: unknown[] = [];
  /** Why nothing typed gets through at the moment. */
  broken: Error | null = null;
  readonly #handlers = new Map<string, Handler>();
  readonly #answers = new Map<string, Answer>();

  constructor(private readonly options?: RoomOptions) {}

  readonly localParticipant = {
    identity: "user",
    connectionQuality: "excellent",
    getTrackPublication: () => undefined,
    createTracks: () => Promise.resolve([]),
    setMicrophoneEnabled: () => Promise.resolve(),
    setAttributes: () => Promise.resolve(),
    sendText: (text: string) => {
      if (this.broken) return Promise.reject(this.broken);
      this.received.push(text);
      return Promise.resolve();
    },
    performRpc: ({ payload }: { payload: string }) => {
      this.told.push(JSON.parse(payload));
      return Promise.resolve("");
    },
  };

  on(event: string, handler: Handler) {
    this.#handlers.set(event, handler);
    return this;
  }
  registerTextStreamHandler() {}
  registerRpcMethod(method: string, answer: Answer) {
    this.#answers.set(method, answer);
  }
  connect() {
    FakeRoom.joined.push(this);
    if (this.options?.disconnectOnPageLeave !== false) {
      window.addEventListener("pagehide", this.close, { once: true });
      window.addEventListener("beforeunload", this.close, { once: true });
    }
    this.#handlers.get("connectionStateChanged")?.();
    if (FakeRoom.isAttended) this.bringAssistant();
    return Promise.resolve();
  }
  disconnect() {
    this.close();
    return Promise.resolve();
  }

  /** The assistant comes, and listens. */
  bringAssistant() {
    this.remoteParticipants.set("assistant", {
      identity: "assistant",
      isAgent: true,
      connectionQuality: "excellent",
      attributes: { [AGENT_STATE_ATTRIBUTE]: "listening" },
    });
    this.#handlers.get("participantConnected")?.();
  }

  /** The room is gone, be it on purpose. */
  close = () => {
    if (this.state === "disconnected") return;
    this.state = "disconnected";
    this.remoteParticipants.clear();
    this.#handlers.get("connectionStateChanged")?.();
    this.#handlers.get("disconnected")?.();
  };

  /** The assistant asks something of the page. */
  async call<Name extends PageRpcName>(
    name: Name,
    params: PageRpcParams<Name>,
  ) {
    const reply = await this.#answers.get(PAGE_RPC[name].method)?.({
      payload: JSON.stringify(params),
      responseTimeout: 30_000,
    });
    if (!reply?.includes('"ok":true')) throw new Error(`${name}: ${reply}`);
  }
}
