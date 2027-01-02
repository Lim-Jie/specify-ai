"use client";

import {
  SettingsCard,
  SettingsSection,
  SettingsSkeleton,
} from "@/app/(authenticated)/_components/settings-section";
import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { canManageMembers } from "@/app/_domains/organization/_helpers/organization-roles";
import { useActiveMemberRole } from "@/lib/auth";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui/components/tabs";
import { parseAsString, useQueryState } from "nuqs";
import { OrganizationGeneralTab } from "./general/organization-general-tab.client";
import { LeaveOrganizationSection } from "./leave-organization/leave-organization-section.client";
import { InviteMemberButton } from "./members/invite-member-button.client";
import { OrganizationMembersTab } from "./members/organization-members-tab.client";

export function OrganizationPage() {
  const { data: memberRole, isPending } = useActiveMemberRole();
  const [tab, setTab] = useQueryState(
    "tab",
    parseAsString.withDefault("general"),
  );

  const showManagementTabs = canManageMembers(memberRole?.role ?? "");

  return (
    <DashboardPageContent
      title="Organization"
      actions={
        showManagementTabs && tab === "members" && <InviteMemberButton />
      }
      width="settings"
      breadcrumbs={[{ label: "Organization" }]}
    >
      {isPending && <SettingsSkeleton rows={2} hasFooter />}

      {!isPending && !showManagementTabs && (
        <SettingsSection title="Leave organization">
          <SettingsCard>
            <LeaveOrganizationSection />
          </SettingsCard>
        </SettingsSection>
      )}

      {showManagementTabs && (
        <Tabs value={tab} onValueChange={setTab} className="gap-8">
          <TabsList>
            <TabsTrigger value="general">General</TabsTrigger>
            <TabsTrigger value="members">Members</TabsTrigger>
          </TabsList>

          <TabsContent value="general">
            <OrganizationGeneralTab />
          </TabsContent>

          <TabsContent value="members">
            <OrganizationMembersTab />
          </TabsContent>
        </Tabs>
      )}
    </DashboardPageContent>
  );
}
