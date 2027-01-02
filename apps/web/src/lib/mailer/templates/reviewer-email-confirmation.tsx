import { EmailAction, EmailLayout, EmailText } from "./email-layout";

export type ReviewerEmailConfirmationEmailProps = {
  confirmLink: string;
};

// The address may be a stranger's, typed by someone else: the email carries no
// text anybody wrote, only what confirming does and how to ignore it.
export function ReviewerEmailConfirmationEmail({
  confirmLink,
}: ReviewerEmailConfirmationEmailProps) {
  return (
    <EmailLayout
      title="Confirm your email address"
      note="If you did not expect this email, ignore it. Nothing is sent to this address unless it is confirmed. The link expires in 48 hours."
    >
      <EmailText>
        This address was entered to receive an email when the status of feedback
        given on a website changes. Confirm it to receive these updates.
      </EmailText>
      <EmailAction href={confirmLink}>Confirm email</EmailAction>
    </EmailLayout>
  );
}
