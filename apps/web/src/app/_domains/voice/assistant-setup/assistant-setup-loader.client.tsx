"use client";

import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Skeleton } from "@workspace/ui/components/skeleton";
import type { JSX } from "react";
import type { GetAssistantSetupOutput } from "../_services/get-assistant-setup";
import { useAssistantSetup } from "./use-assistant-setup";

export type AssistantSetupProps = {
  organization: { id: string; name: string };
  setup: GetAssistantSetupOutput;
};

type AssistantSetupLoaderProps = {
  /** How many rows to hold the place of, so that the page does not jump. */
  rows: number;
  children: (props: AssistantSetupProps) => JSX.Element;
};

export function AssistantSetupLoader({
  rows,
  children,
}: AssistantSetupLoaderProps) {
  const { organization, setupQuery } = useAssistantSetup();
  const skeleton = <ConnectionRowsSkeleton rows={rows} />;
  if (!organization) return skeleton;

  return matchQueryStatus(setupQuery, {
    Loading: skeleton,
    Errored: (error) => (
      <Alert variant="destructive">
        <AlertTitle>Failed to load the connections</AlertTitle>
        <AlertDescription>{getErrorMessage(error)}</AlertDescription>
      </Alert>
    ),
    Empty: (
      <Alert>
        <AlertDescription>The connections are unavailable.</AlertDescription>
      </Alert>
    ),
    Success: ({ data }) => children({ organization, setup: data }),
  });
}

type ConnectionRowsSkeletonProps = {
  rows: number;
};

function ConnectionRowsSkeleton({ rows }: ConnectionRowsSkeletonProps) {
  return (
    <div className="flex flex-col gap-6">
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex items-start gap-4">
          <Skeleton className="size-8 rounded-sm" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-56" />
            <Skeleton className="h-8 w-48" />
          </div>
        </div>
      ))}
    </div>
  );
}
