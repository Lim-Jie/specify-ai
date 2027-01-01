import { canSendEmail } from "@/lib/mailer/client";
import { PreconditionFailedError } from "@/server/errors/domain-errors";

export const EMAIL_UNAVAILABLE_MESSAGE =
  "This server cannot send email yet, so nothing was saved or sent. Its administrator must set up email first.";

/**
 * Refuses what only an email can complete, to be called before anything is
 * stored. Better Auth sends in the background, so a mailer that is not set up
 * would otherwise show in the server log alone.
 */
export function requireMailer() {
  if (!canSendEmail()) {
    throw new PreconditionFailedError(EMAIL_UNAVAILABLE_MESSAGE);
  }
}
