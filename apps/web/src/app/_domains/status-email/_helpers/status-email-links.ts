import { getAppUrl } from "@/utils/url/get-app-url";

import { createStatusEmailToken } from "./status-email-token";

type LinkTarget = { reviewerId: string; email: string };

/** The page with the button that confirms the address. */
export function buildConfirmLink(target: LinkTarget, baseUrl = getAppUrl()) {
  const token = createStatusEmailToken({ purpose: "confirm", ...target });
  return `${baseUrl}/email/confirm?${new URLSearchParams({ token }).toString()}`;
}

/**
 * The page with the button that stops the emails, and the address a mail
 * client posts to for a one-click unsubscribe (RFC 8058). Neither changes
 * anything on GET, since mail scanners open every link.
 */
export function buildUnsubscribeLinks(
  target: LinkTarget,
  baseUrl = getAppUrl(),
) {
  const query = new URLSearchParams({
    token: createStatusEmailToken({ purpose: "unsubscribe", ...target }),
  }).toString();
  return {
    page: `${baseUrl}/email/unsubscribe?${query}`,
    oneClick: `${baseUrl}/api/email/unsubscribe?${query}`,
  };
}
