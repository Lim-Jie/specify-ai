import { EmailAction, EmailLayout, EmailNote, EmailText } from "./email-layout";

export type WebhookEndpointDisabledEmailProps = {
  endpointUrl: string;
  endpointDescription?: string;
  endpointLink: string;
};

export function WebhookEndpointDisabledEmail({
  endpointUrl,
  endpointDescription,
  endpointLink,
}: WebhookEndpointDisabledEmailProps) {
  return (
    <EmailLayout
      title="A webhook endpoint was disabled"
      note="You receive this email as an owner or admin of the organization."
    >
      <EmailText>
        <strong className="break-all">{endpointUrl}</strong>
      </EmailText>
      {endpointDescription ? (
        <EmailNote>{endpointDescription}</EmailNote>
      ) : null}
      <EmailText>
        This endpoint was disabled after 5 days of failed attempts.
      </EmailText>
      <EmailText>
        Nothing is sent to it while it is disabled, and the events of that
        period are not sent later. Once your receiver is fixed, enable the
        endpoint from its page.
      </EmailText>
      <EmailAction href={endpointLink}>View endpoint</EmailAction>
    </EmailLayout>
  );
}
