import { isAllowedOrigin } from "@/app/_domains/project/_helpers/is-allowed-origin";
import { findProjectByPublicId } from "@/app/_domains/project/_services/find-project-by-public-id";
import { findReviewerByToken } from "@/app/_domains/project/_services/find-reviewer-by-token";
import { checkRateLimit } from "@/server/rate-limit/check-rate-limit";

function refuse(error: string, status: 401 | 403 | 429) {
  return { caller: null, refusal: { error, status } };
}

/**
 * The Project and the Reviewer behind a call from a staging site, or why it is
 * turned away. Every voice route starts here.
 */
export async function getVoiceCaller(
  headers: Headers,
  rateLimitKey: "read" | "voice",
) {
  const project = await findProjectByPublicId(headers.get("x-api-key"));
  if (!project) return refuse("Unauthorized", 401);

  if (!isAllowedOrigin(headers, project.siteUrl)) {
    return refuse("Origin not allowed", 403);
  }

  const reviewer = await findReviewerByToken(
    headers.get("x-reviewer-token"),
    project.id,
  );
  if (!reviewer) return refuse("Invalid reviewer token", 403);

  const { allowed } = await checkRateLimit(project.id, rateLimitKey);
  if (!allowed) return refuse("Rate limit exceeded. Try again later.", 429);

  return { caller: { project, reviewer }, refusal: null };
}

export type GetVoiceCallerOutput = Awaited<ReturnType<typeof getVoiceCaller>>;
