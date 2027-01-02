import { getAppUrl } from "@/utils/url/get-app-url";
import { EmailAction, EmailLayout, EmailText } from "./email-layout";
type OrganizationInvitationProps = {
  organizationName?: string;
  inviterName?: string;
  invitationLink?: string;
  role?: string;
};

const baseUrl = getAppUrl();

export function OrganizationInvitation({
  organizationName = "My organization",
  inviterName = "A user",
  invitationLink = `${baseUrl}/organization/invitations`,
  role = "member",
}: OrganizationInvitationProps) {
  return (
    <EmailLayout
      title="Invitation to join an organization"
      note="If you weren't expecting this invitation, you can safely ignore this email."
    >
      <EmailText>
        <strong>{inviterName}</strong> has invited you to join the organization{" "}
        <strong>{organizationName}</strong> as a <strong>{role}</strong>.
      </EmailText>
      <EmailAction href={invitationLink}>View invitation</EmailAction>
    </EmailLayout>
  );
}
