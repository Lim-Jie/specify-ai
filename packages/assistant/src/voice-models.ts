import type { VoiceModels } from "@workspace/voice-protocol";

import type { Caller } from "./end-conversation.js";

const UNKNOWN: VoiceModels = {
  status: "unavailable",
  models: [],
  defaultModel: "",
};

// Checked by hand: the protocol's schema would bring Zod into the first file.
function isVoiceModels(body: unknown): body is VoiceModels {
  return (
    typeof body === "object" &&
    body !== null &&
    "status" in body &&
    "defaultModel" in body &&
    "models" in body &&
    Array.isArray(body.models)
  );
}

/**
 * The Claude models the Reviewer can choose from, for the settings and the
 * conversation alike. Null when there is nothing to choose: Claude is not
 * connected, the assistant is off, or the dashboard is older than this.
 */
export async function fetchVoiceModels({
  apiOrigin,
  projectId,
  reviewerToken,
}: Caller): Promise<VoiceModels | null> {
  const response = await fetch(`${apiOrigin}/api/v1/voice/models`, {
    headers: { "X-API-Key": projectId, "X-Reviewer-Token": reviewerToken },
    // The page's address can hold a secret, whatever policy the site has.
    referrerPolicy: "strict-origin",
  }).catch(() => null);
  if (response?.status === 403 || response?.status === 404) return null;
  const body: unknown = response?.ok
    ? await response.json().catch(() => null)
    : null;
  if (!isVoiceModels(body)) return UNKNOWN;
  return body.status === "not_connected" ? null : body;
}
