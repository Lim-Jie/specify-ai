import { EmailLink, EmailNote, EmailText, PlainEmail } from "./email-layout";

export type TestimonialRequestReminderEmailProps = {
  recipientName?: string;
  formUrl: string;
  declineUrl: string;
};

export function TestimonialRequestReminderEmail({
  recipientName,
  formUrl,
  declineUrl,
}: TestimonialRequestReminderEmailProps) {
  return (
    <PlainEmail>
      <EmailText>{recipientName ? `Hi ${recipientName},` : "Hi,"}</EmailText>
      <EmailText>A quick follow-up on our note from last week.</EmailText>
      <EmailText>
        If you have two minutes, we&apos;d really value your take on Specify.
        Even one sentence makes a difference.
      </EmailText>
      <EmailText>
        <EmailLink href={formUrl}>{formUrl}</EmailLink>
      </EmailText>
      <EmailText>Specify</EmailText>
      <EmailNote>
        Don&apos;t want to be asked again?{" "}
        <EmailLink href={declineUrl}>{declineUrl}</EmailLink>
      </EmailNote>
    </PlainEmail>
  );
}
