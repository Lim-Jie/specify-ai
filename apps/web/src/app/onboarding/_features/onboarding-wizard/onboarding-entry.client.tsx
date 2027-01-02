"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@workspace/ui/components/skeleton";
import * as React from "react";
import { JoinOrganizationStep } from "../join-organization/join-organization-step.client";
import { OnboardingWizard } from "./onboarding-wizard.client";

export function OnboardingEntry() {
  const trpc = useTRPC();
  const [isSettingUpOwnProject, setIsSettingUpOwnProject] =
    React.useState(false);
  const invitationsQuery = useQuery(
    trpc.onboarding.listInvitations.queryOptions(),
  );

  if (isSettingUpOwnProject) {
    return <OwnProjectSetup />;
  }

  // A failed invitation lookup must not block sign-up, so it falls back to
  // the regular setup, as does a User nobody invited.
  return matchQueryStatus(invitationsQuery, {
    Loading: <OnboardingSkeleton />,
    Errored: <OwnProjectSetup />,
    Empty: <OwnProjectSetup />,
    Success: ({ data: invitations }) => (
      <div className="rounded-xl border bg-card p-6 sm:p-8">
        <JoinOrganizationStep
          invitations={invitations}
          onSetUpOwnProject={() => setIsSettingUpOwnProject(true)}
        />
      </div>
    ),
  });
}

function OwnProjectSetup() {
  const trpc = useTRPC();
  const projectQuery = useQuery(trpc.onboarding.findProject.queryOptions());

  return matchQueryStatus(projectQuery, {
    Loading: <OnboardingSkeleton />,
    Errored: <OnboardingWizard createdProjectId={null} />,
    Success: ({ data: project }) => (
      <OnboardingWizard createdProjectId={project?.publicId ?? null} />
    ),
  });
}

function OnboardingSkeleton() {
  return (
    <div className="flex flex-col gap-8">
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-76 w-full rounded-xl" />
    </div>
  );
}
