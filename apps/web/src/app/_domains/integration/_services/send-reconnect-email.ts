import { mailer } from "@/lib/mailer/client";
import { SENDER_EMAIL } from "@/lib/mailer/constants";

/**
 * Sends the email that asks to reconnect a service to each owner and admin.
 * Settled one by one, so an address the mailer refuses neither keeps the others
 * from being told nor has them told again by a retry: it throws only when every
 * send failed.
 */
export async function sendReconnectEmail({
  recipients,
  subject,
  body,
}: {
  recipients: string[];
  subject: string;
  body: string;
}) {
  const results = await Promise.allSettled(
    recipients.map((to) =>
      mailer.emails.send({ from: SENDER_EMAIL, to, subject, body }),
    ),
  );
  const refusals = results.filter((result) => result.status === "rejected");
  const [firstRefusal] = refusals;
  if (firstRefusal && refusals.length === results.length) {
    throw firstRefusal.reason;
  }

  return {
    notified: results.length - refusals.length,
    failed: refusals.length,
  };
}
