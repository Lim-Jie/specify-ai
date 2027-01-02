import { canSendEmail } from "@/lib/mailer/client";
import { EMAIL_UNAVAILABLE_MESSAGE } from "@/server/mailer/require-mailer";
import { APIError, createAuthMiddleware } from "better-auth/api";

/**
 * `requireMailer` for an email change, which the browser asks Better Auth for
 * with no service of ours in between.
 */
export const requireMailerHook = createAuthMiddleware(async ({ path }) => {
  if (path !== "/change-email" || canSendEmail()) return;
  throw new APIError("PRECONDITION_FAILED", {
    message: EMAIL_UNAVAILABLE_MESSAGE,
  });
});
