import {
  createLivekitDispatchClient,
  createLivekitRoomClient,
} from "@/server/livekit/livekit-clients";
import type { LivekitConfig } from "@/server/livekit/livekit-config";
import {
  AGENT_NAME,
  roomNameFor,
  userIdentityFor,
} from "@workspace/voice-protocol";
import {
  isAgentOnItsWay,
  isAgentParticipant,
} from "../_helpers/read-agent-presence";

type GetVoiceRoomInput = {
  conversationId: string;
  livekit: LivekitConfig;
};

/** Who is in the LiveKit room of a conversation, or null when it is closed. */
export async function getVoiceRoom({
  conversationId,
  livekit,
}: GetVoiceRoomInput) {
  const room = roomNameFor(conversationId);
  const rooms = createLivekitRoomClient(livekit);
  if ((await rooms.listRooms([room])).length === 0) return null;

  const [participants, dispatches] = await Promise.all([
    rooms.listParticipants(room),
    createLivekitDispatchClient(livekit).listDispatch(room),
  ]);

  return {
    hasUser: participants.some(
      ({ identity }) => identity === userIdentityFor(conversationId),
    ),
    hasAgent:
      participants.some(isAgentParticipant) ||
      dispatches.some(
        (dispatch) =>
          dispatch.agentName === AGENT_NAME &&
          isAgentOnItsWay(dispatch, new Date()),
      ),
  };
}

export type GetVoiceRoomOutput = Awaited<ReturnType<typeof getVoiceRoom>>;
