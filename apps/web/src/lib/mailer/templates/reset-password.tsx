import { EmailAction, EmailLayout, EmailText } from "./email-layout";

type ResetPasswordProps = {
  resetPasswordLink?: string;
};

export function ResetPassword({ resetPasswordLink }: ResetPasswordProps) {
  return (
    <EmailLayout
      title="Password reset"
      note="If you didn't request this reset, you can safely ignore this email. Your password will remain unchanged."
    >
      <EmailText>
        You requested a password reset. Create a new password with the button
        below.
      </EmailText>
      <EmailText>
        This link will expire in 24 hours for security reasons.
      </EmailText>
      <EmailAction href={resetPasswordLink}>Reset my password</EmailAction>
    </EmailLayout>
  );
}
