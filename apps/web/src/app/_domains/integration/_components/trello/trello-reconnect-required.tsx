import { getAppUrl } from "@/utils/url/get-app-url";
import {
  EmailAction,
  EmailLayout,
  EmailText,
} from "@/lib/mailer/templates/email-layout";
export type TrelloReconnectRequiredProps = {
  organizationName?: string;
  memberDisplayName?: string;
  usesApiKey?: boolean;
  integrationsLink?: string;
};

const baseUrl = getAppUrl();

export function TrelloReconnectRequired({
  organizationName = "your organization",
  memberDisplayName = "the authorizing Trello member",
  usesApiKey = false,
  integrationsLink = `${baseUrl}/integrations`,
}: TrelloReconnectRequiredProps) {
  return (
    <EmailLayout
      title="Trello sync has stopped"
      note="Feedback is still collected while Trello is disconnected. Only the mirroring to Trello cards is paused."
    >
      <EmailText>
        Trello refused the authorization for <strong>{organizationName}</strong>
        , so Specify has stopped syncing with Trello. The connection relied on{" "}
        <strong>{memberDisplayName}</strong>.{" "}
        {usesApiKey
          ? "This happens when the token is revoked, or its API key is deleted."
          : "This usually happens when that member revokes the authorization or loses access to the boards."}
      </EmailText>
      <EmailText>
        Reconnect to resume syncing. Your linked projects and their settings are
        preserved.
      </EmailText>
      <EmailAction href={integrationsLink}>Reconnect Trello</EmailAction>
    </EmailLayout>
  );
}
