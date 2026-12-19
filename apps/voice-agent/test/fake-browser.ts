import type { RemoteTrack } from "@livekit/rtc-node";
import {
  AudioStream,
  LocalAudioTrack,
  Room,
  RoomEvent,
  TrackKind,
  TrackPublishOptions,
  TrackSource,
} from "@livekit/rtc-node";
import {
  AGENT_STATE_ATTRIBUTE,
  CHAT_TOPIC,
  roomNameFor,
  USER_ABSENCE_TIMEOUT_MS,
  userIdentityFor,
} from "@workspace/voice-protocol";
import {
  AccessToken,
  RoomAgentDispatch,
  RoomConfiguration,
} from "livekit-server-sdk";

import type { FakePage } from "./fake-page.js";
import { FakeMicrophone } from "./fake-microphone.js";

/** Not the real name: this worker must never get a real conversation. */
export const SMOKE_AGENT_NAME = "specify-assistant-smoke";

const LOUD = 600;

type LiveKit = { url: string; apiKey: string; apiSecret: string };

/** The User's tab: a microphone, a speaker and the page's RPC handlers. */
export class FakeBrowser {
  readonly room = new Room();
  readonly microphone = new FakeMicrophone();
  /** Those still in a room, so that a failed scenario can be cleaned up. */
  static readonly stillOpen = new Set<FakeBrowser>();
  /** When the assistant's voice was heard. */
  readonly #heard: number[] = [];

  static async open(
    livekit: LiveKit,
    conversationId: string,
    page: FakePage,
  ): Promise<FakeBrowser> {
    const browser = new FakeBrowser();
    const { room, microphone } = browser;
    FakeBrowser.stillOpen.add(browser);
    room.on(RoomEvent.TrackSubscribed, (track) => {
      if (track.kind === TrackKind.KIND_AUDIO) void browser.#listen(track);
    });
    await room.connect(livekit.url, await signToken(livekit, conversationId), {
      autoSubscribe: true,
      dynacast: false,
    });
    for (const method of page.methods()) {
      room.localParticipant?.registerRpcMethod(method, ({ payload }) =>
        Promise.resolve(page.answer(method, payload)),
      );
    }
    const track = LocalAudioTrack.createAudioTrack("mic", microphone.source);
    await room.localParticipant?.publishTrack(
      track,
      new TrackPublishOptions({ source: TrackSource.SOURCE_MICROPHONE }),
    );
    return browser;
  }

  get agent() {
    return [...this.room.remoteParticipants.values()][0];
  }

  get agentState() {
    return this.agent?.attributes[AGENT_STATE_ATTRIBUTE];
  }

  async type(text: string) {
    await this.room.localParticipant?.sendText(text, { topic: CHAT_TOPIC });
  }

  async call(method: string, params: object) {
    const reply = await this.room.localParticipant?.performRpc({
      destinationIdentity: this.agent?.identity ?? "",
      method,
      payload: JSON.stringify(params),
    });
    return JSON.parse(reply ?? "null") as unknown;
  }

  /** The first moment after `time` that the assistant was heard. */
  heardAfter(time: number) {
    return this.#heard.find((at) => at > time);
  }

  lastHeard() {
    return this.#heard.at(-1) ?? 0;
  }

  async close() {
    FakeBrowser.stillOpen.delete(this);
    await this.room.disconnect();
    await this.microphone.close();
  }

  async #listen(track: RemoteTrack) {
    for await (const frame of new AudioStream(track, 24_000, 1)) {
      if (frame.data.some((sample) => Math.abs(sample) > LOUD)) {
        this.#heard.push(Date.now());
      }
    }
  }
}

/**
 * Like the token the web app makes. Without `departureTimeout`, LiveKit closes
 * the room 20 seconds after the User left, however long the agent would wait.
 */
function signToken(livekit: LiveKit, conversationId: string) {
  const token = new AccessToken(livekit.apiKey, livekit.apiSecret, {
    identity: userIdentityFor(conversationId),
    ttl: "10m",
  });
  token.addGrant({
    roomJoin: true,
    room: roomNameFor(conversationId),
    canSubscribe: true,
    canPublish: true,
    canPublishData: true,
  });
  token.roomConfig = new RoomConfiguration({
    departureTimeout: USER_ABSENCE_TIMEOUT_MS / 1000 + 30,
    agents: [
      new RoomAgentDispatch({
        agentName: SMOKE_AGENT_NAME,
        metadata: JSON.stringify({ conversationId }),
      }),
    ],
  });
  return token.toJwt();
}
