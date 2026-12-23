import { createHmac, hkdfSync, timingSafeEqual } from "node:crypto";

import { requireEnv } from "@/utils/environment/require-env";
import { getAuthBaseUrl } from "@/utils/url/get-auth-base-url";

/** The page as the Reviewer saw it, or with the suggested changes applied. */
export type ScreenshotKind = "before" | "after";

// Derived from the auth secret, like the key of a Share link. Rotating that
// secret stops every screenshot link already posted in a Tracker.
function getLinkKey() {
  return Buffer.from(
    hkdfSync(
      "sha256",
      requireEnv("BETTER_AUTH_SECRET", process.env.BETTER_AUTH_SECRET),
      "",
      "specify:screenshot-link",
      32,
    ),
  );
}

function signScreenshotLink(feedbackId: string, kind: ScreenshotKind) {
  return createHmac("sha256", getLinkKey())
    .update(`${feedbackId}:${kind}`)
    .digest("base64url");
}

/**
 * A lasting address for a Feedback's screenshot, for an Issue whose readers
 * have no dashboard login: each visit redirects to a freshly signed URL, where
 * a signed URL written into the Issue would stop opening after an hour. The
 * token makes the address unguessable, so knowing a Feedback id is not enough.
 */
export function buildScreenshotLink(
  feedbackId: string,
  kind: ScreenshotKind,
  baseUrl = getAuthBaseUrl(),
) {
  const query = new URLSearchParams({
    kind,
    token: signScreenshotLink(feedbackId, kind),
  });
  return `${baseUrl}/api/feedback/${encodeURIComponent(feedbackId)}/screenshot?${query.toString()}`;
}

export function isScreenshotLinkToken(
  feedbackId: string,
  kind: ScreenshotKind,
  token: string,
) {
  const expected = Buffer.from(signScreenshotLink(feedbackId, kind));
  const actual = Buffer.from(token);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
