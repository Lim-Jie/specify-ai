import { getAppUrl } from "@/utils/url/get-app-url";
import {
  EmailAction,
  EmailLayout,
  EmailText,
} from "@/lib/mailer/templates/email-layout";
export type JiraReconnectRequiredProps = {
  organizationName?: string;
  siteName?: string;
  /** Connected with a pasted API token rather than through Atlassian's consent. */
  usesApiToken?: boolean;
  integrationsLink?: string;
};

const baseUrl = getAppUrl();

export function JiraReconnectRequired({
  organizationName = "your organization",
  siteName = "your Jira site",
  usesApiToken = false,
  integrationsLink = `${baseUrl}/integrations`,
}: JiraReconnectRequiredProps) {
  return (
    <EmailLayout
      title="Jira sync has stopped"
      note="Feedback is still collected while Jira is disconnected. Only the mirroring to Jira issues is paused."
    >
      <EmailText>
        The Jira authorization for <strong>{organizationName}</strong> is no
        longer valid, so Specify has stopped syncing with{" "}
        <strong>{siteName}</strong>.{" "}
        {usesApiToken
          ? "This happens when the API token expires or is deleted, or when its account loses access to the site."
          : "This usually happens when the person who connected Jira loses access to the site or revokes the authorization."}
      </EmailText>
      <EmailText>
        {usesApiToken
          ? "Paste a new token to resume syncing."
          : "Reconnect to resume syncing."}{" "}
        Your linked projects and their settings are preserved.
      </EmailText>
      <EmailAction href={integrationsLink}>Reconnect Jira</EmailAction>
    </EmailLayout>
  );
}
