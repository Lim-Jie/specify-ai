import { mailer } from "@/lib/mailer/client";
import { SENDER_EMAIL } from "@/lib/mailer/constants";
import { ResetPassword } from "@/lib/mailer/templates/reset-password";
import { render } from "@react-email/components";
import type { BetterAuthOptions } from "better-auth";

export const emailAndPassword: NonNullable<
  BetterAuthOptions["emailAndPassword"]
> = {
  enabled: true,
  requireEmailVerification: true,
  autoSignIn: true,
  revokeSessionsOnPasswordReset: true,

  sendResetPassword: async ({ user, url }) => {
    const body = await render(<ResetPassword resetPasswordLink={url} />);

    await mailer.emails.send({
      from: SENDER_EMAIL,
      to: user.email.toLowerCase().trim(),
      subject: "Password reset",
      body,
    });
  },
};
