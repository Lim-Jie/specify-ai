import { fetchApi } from "@workspace/widget-core";

export type Caller = {
  apiOrigin: string;
  projectId: string;
  reviewerToken: string;
};

/** Best effort: the agent ends the conversation too when it can. */
export async function endConversation(
  { apiOrigin, projectId, reviewerToken }: Caller,
  conversationId: string,
) {
  await fetchApi(`${apiOrigin}/api/v1/voice/sessions/${conversationId}/end`, {
    method: "POST",
    headers: { "X-API-Key": projectId, "X-Reviewer-Token": reviewerToken },
    // The User often leaves the page right after.
    keepalive: true,
  }).catch(() => null);
}
