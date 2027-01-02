import { EmailText, PlainEmail } from "./email-layout";

export type WelcomeEmailProps = {
  userName?: string;
};

// Deliberately unstyled and without a Preview: the inbox shows the opening
// lines, as it would for a note typed by hand.
export function WelcomeEmail({ userName }: WelcomeEmailProps) {
  return (
    <PlainEmail>
      <EmailText>{userName ? `Hi ${userName},` : "Hi,"}</EmailText>
      <EmailText>Thanks for signing up to Specify.</EmailText>
      <EmailText>
        One quick question: are you collecting feedback for client websites
        (agency or freelance), or for your own product?
      </EmailText>
      <EmailText>
        A one-word reply is enough. If anything blocks you while installing
        Specify, reply here and we&apos;ll help.
      </EmailText>
      <EmailText>Specify</EmailText>
    </PlainEmail>
  );
}
