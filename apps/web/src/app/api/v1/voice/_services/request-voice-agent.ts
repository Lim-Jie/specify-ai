import { createLivekitDispatchClient } from "@/server/livekit/livekit-clients";
import type { LivekitConfig } from "@/server/livekit/livekit-config";
import { AGENT_NAME, roomNameFor } from "@workspace/voice-protocol";

type RequestVoiceAgentInput = {
  conversationId: string;
  livekit: LivekitConfig;
};

/**
 * Sends an agent into a room that is already open. LiveKit reads the token's
 * own dispatch only when it creates the room, so a room whose agent crashed or
 * left would stay without one.
 */
export async function requestVoiceAgent({
  conversationId,
  livekit,
}: RequestVoiceAgentInput) {
  await createLivekitDispatchClient(livekit).createDispatch(
    roomNameFor(conversationId),
    AGENT_NAME,
    { metadata: JSON.stringify({ conversationId }) },
  );
}
