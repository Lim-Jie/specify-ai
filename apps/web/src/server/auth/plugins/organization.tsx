import { ORGANIZATION_ROLES } from "@/app/_domains/organization";
import { deleteOrganizationContents } from "@/app/(authenticated)/organization/_services/delete-organization-contents";
import { mailer } from "@/lib/mailer/client";
import { SENDER_EMAIL } from "@/lib/mailer/constants";
import { OrganizationInvitation } from "@/lib/mailer/templates/organization-invitation";
import { PreconditionFailedError } from "@/server/errors/domain-errors";
import { getAppUrl } from "@/utils/url/get-app-url";
import { render } from "@react-email/components";
import { APIError } from "better-auth/api";
import { organization } from "better-auth/plugins";

// Widened so an invitation role outside the known set reads as `undefined`.
const ROLE_LABELS: Partial<Record<string, string>> = ORGANIZATION_ROLES;

export const organizationPlugin = organization({
  schema: {
    organization: {
      additionalFields: {
        isDefault: {
          type: "boolean",
          required: true,
          defaultValue: false,
        },
      },
    },
  },
  organizationHooks: {
    beforeDeleteOrganization: async ({ organization: org, user }) => {
      try {
        await deleteOrganizationContents({
          organizationId: org.id,
          userId: user.id,
        });
      } catch (error) {
        // The message is the copy that the toast shows.
        if (error instanceof PreconditionFailedError) {
          throw new APIError("PRECONDITION_FAILED", { message: error.message });
        }
        throw error;
      }
    },
  },
  sendInvitationEmail: async (data) => {
    try {
      const { email, organization: org, inviter } = data;
      const normalizedEmail = email.toLowerCase().trim();
      const from = SENDER_EMAIL;
      const inviterName = inviter.user.name || inviter.user.email;
      const role = ROLE_LABELS[data.role] ?? data.role;
      const invitationLink = `${getAppUrl()}/organization/invitations`;

      const body = await render(
        <OrganizationInvitation
          organizationName={org.name}
          inviterName={inviterName}
          invitationLink={invitationLink}
          role={role}
        />,
      );

      await mailer.emails.send({
        from,
        to: normalizedEmail,
        subject: `Invitation to join ${org.name}`,
        body,
      });
    } catch (error) {
      console.error("Error sending organization invitation email:", error);
    }
  },
});
