import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { ReceivedInvitationsList } from "./_features/received-invitations-list.client";

export default function InvitationsPage() {
  return (
    <DashboardPageContent
      title="Invitations"
      width="settings"
      breadcrumbs={[
        { label: "Organization", link: "/organization" },
        { label: "Invitations" },
      ]}
    >
      <ReceivedInvitationsList />
    </DashboardPageContent>
  );
}
