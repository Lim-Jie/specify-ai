"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { ActiveProjectContent } from "@/app/_domains/project/active-project/active-project-content.client";
import {
  ConversationsList,
  ConversationsSkeleton,
} from "./conversations-list.client";

export function ConversationsPage() {
  return (
    <DashboardPageContent
      title="Conversations"
      breadcrumbs={[
        { label: "Users", link: "/users" },
        { label: "Conversations" },
      ]}
    >
      <ActiveProjectContent
        loading={<ConversationsSkeleton />}
        emptyDescription="Choose a project from the sidebar to see its conversations."
      >
        {({ id }) => <ConversationsList projectId={id} />}
      </ActiveProjectContent>
    </DashboardPageContent>
  );
}
