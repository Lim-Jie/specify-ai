import { EmailAction, EmailLayout, EmailText } from "./email-layout";

type VerifyEmailProps = {
  verificationLink?: string;
};

export function VerifyEmail({ verificationLink }: VerifyEmailProps) {
  return (
    <EmailLayout
      title="Verify your email address"
      note="If you didn't create an account, you can safely ignore this email."
    >
      <EmailText>
        Thank you for signing up. To finish setting up your account, verify your
        email address.
      </EmailText>
      <EmailAction href={verificationLink}>Verify my email</EmailAction>
    </EmailLayout>
  );
}
