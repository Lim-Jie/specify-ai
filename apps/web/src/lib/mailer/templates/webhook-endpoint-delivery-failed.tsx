import { EmailAction, EmailLayout, EmailNote, EmailText } from "./email-layout";

export type WebhookEndpointDeliveryFailedEmailProps = {
  endpointUrl: string;
  endpointDescription?: string;
  /** The day the endpoint becomes Disabled if nothing succeeds, formatted. */
  disabledOn: string;
  endpointLink: string;
};

export function WebhookEndpointDeliveryFailedEmail({
  endpointUrl,
  endpointDescription,
  disabledOn,
  endpointLink,
}: WebhookEndpointDeliveryFailedEmailProps) {
  return (
    <EmailLayout
      title="A webhook endpoint is failing"
      note="You receive this email as an owner or admin of the organization. We send it once until a delivery to this endpoint succeeds again."
    >
      <EmailText>
        <strong className="break-all">{endpointUrl}</strong>
      </EmailText>
      {endpointDescription ? (
        <EmailNote>{endpointDescription}</EmailNote>
      ) : null}
      <EmailText>
        A webhook event could not be delivered to this endpoint after 8
        attempts.
      </EmailText>
      <EmailText>
        If no delivery succeeds by {disabledOn}, the endpoint will be disabled
        and nothing more will be sent to it.
      </EmailText>
      <EmailAction href={endpointLink}>View endpoint</EmailAction>
    </EmailLayout>
  );
}
