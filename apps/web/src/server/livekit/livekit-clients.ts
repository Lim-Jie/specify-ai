import "server-only";

import { AgentDispatchClient, RoomServiceClient } from "livekit-server-sdk";
import type { LivekitConfig } from "./livekit-config";

// A Reviewer is waiting on the button, so a LiveKit that is down must not hold
// the answer for the SDK's default minute.
const OPTIONS = { requestTimeout: 5 };

export function createLivekitRoomClient({
  apiHost,
  apiKey,
  apiSecret,
}: LivekitConfig) {
  return new RoomServiceClient(apiHost, apiKey, apiSecret, OPTIONS);
}

export function createLivekitDispatchClient({
  apiHost,
  apiKey,
  apiSecret,
}: LivekitConfig) {
  return new AgentDispatchClient(apiHost, apiKey, apiSecret, OPTIONS);
}
