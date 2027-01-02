import { EmailLink, EmailNote, EmailText, PlainEmail } from "./email-layout";

export type TestimonialRequestEmailProps = {
  recipientName?: string;
  feedbackCount: number;
  organizationName: string;
  formUrl: string;
  declineUrl: string;
};

// Same hand-typed style as the welcome email: no layout, no Preview, no
// button, the link written out in full.
export function TestimonialRequestEmail({
  recipientName,
  feedbackCount,
  organizationName,
  formUrl,
  declineUrl,
}: TestimonialRequestEmailProps) {
  return (
    <PlainEmail>
      <EmailText>{recipientName ? `Hi ${recipientName},` : "Hi,"}</EmailText>
      <EmailText>
        Your team has handled {feedbackCount} reports through Specify so far.
        Thanks for trusting it with real work.
      </EmailText>
      <EmailText>
        We have a favor to ask: would you take two minutes to share your
        experience?
      </EmailText>
      <EmailText>
        A few sentences and a rating is all it takes. Your name, photo and a
        link to {organizationName} go with the quote, so people who read it can
        find you.
      </EmailText>
      <EmailText>
        <EmailLink href={formUrl}>{formUrl}</EmailLink>
      </EmailText>
      <EmailText>It helps more than you&apos;d think.</EmailText>
      <EmailText>Specify</EmailText>
      <EmailNote>
        Don&apos;t want to be asked again?{" "}
        <EmailLink href={declineUrl}>{declineUrl}</EmailLink>
      </EmailNote>
    </PlainEmail>
  );
}
