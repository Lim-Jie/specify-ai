import type { LivekitConfig } from "@/server/livekit/livekit-config";
import {
  AGENT_NAME,
  MODEL_ATTRIBUTE,
  roomNameFor,
  USER_ABSENCE_TIMEOUT_MS,
  userIdentityFor,
} from "@workspace/voice-protocol";
import {
  AccessToken,
  RoomAgentDispatch,
  RoomConfiguration,
  TrackSource,
} from "livekit-server-sdk";

/** Longer than the agent waits for the reviewer, so that it decides and not LiveKit. */
const DEPARTURE_TIMEOUT_SECONDS = USER_ABSENCE_TIMEOUT_MS / 1000 + 30;

type SignVoiceAccessTokenInput = {
  conversationId: string;
  reviewerName: string;
  model: string;
  livekit: LivekitConfig;
};

/**
 * The key to one conversation's room and no other. It only has to be valid when
 * the browser connects: LiveKit hands a connected client fresh tokens, which it
 * reconnects with.
 */
export async function signVoiceAccessToken({
  conversationId,
  reviewerName,
  model,
  livekit,
}: SignVoiceAccessTokenInput) {
  const token = new AccessToken(livekit.apiKey, livekit.apiSecret, {
    identity: userIdentityFor(conversationId),
    name: reviewerName,
    ttl: "10m",
    attributes: { [MODEL_ATTRIBUTE]: model },
  });
  token.addGrant({
    roomJoin: true,
    room: roomNameFor(conversationId),
    canSubscribe: true,
    canPublish: true,
    canPublishSources: [TrackSource.MICROPHONE],
    canPublishData: true,
    // To switch the model while they talk.
    canUpdateOwnMetadata: true,
  });
  token.roomConfig = new RoomConfiguration({
    departureTimeout: DEPARTURE_TIMEOUT_SECONDS,
    agents: [
      new RoomAgentDispatch({
        agentName: AGENT_NAME,
        metadata: JSON.stringify({ conversationId }),
      }),
    ],
  });
  return token.toJwt();
}
