"use client";

import {
  SettingsRow,
  SettingsRowsSkeleton,
} from "@/app/(authenticated)/_components/settings-section";
import { formatDurationInMinutes } from "@/app/_domains/subscription";
import type { NarratedRecordingUsage as Usage } from "@/app/_domains/subscription/_services/get-narrated-recording-usage";
import { useActiveOrganization } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";

/**
 * The row of a card that says how many narrated Recordings the Organization
 * has received against its Plan.
 * Renders nothing off the cloud, where nothing is counted, and nothing on a
 * failed read: the counter is information, not a gate.
 */
export function NarratedRecordingUsage() {
  const trpc = useTRPC();
  const { data: activeOrg } = useActiveOrganization();

  const usageQuery = useQuery(
    trpc.subscription.getNarratedRecordingUsage.queryOptions(
      { organizationId: activeOrg?.id ?? "" },
      { enabled: !!activeOrg?.id },
    ),
  );

  return matchQueryStatus(usageQuery, {
    Loading: <SettingsRowsSkeleton rows={1} />,
    Errored: <></>,
    Empty: <></>,
    Success: ({ data: usage }) =>
      usage.isCloud ? <UsageRow usage={usage} /> : <></>,
  });
}

type UsageRowProps = { usage: Usage };

function UsageRow({ usage }: UsageRowProps) {
  return (
    <SettingsRow
      label="Narrated recordings"
      description={`Up to ${formatDurationInMinutes(usage.maxDurationSeconds)} each.`}
    >
      <div className="flex flex-col gap-1">
        <p className="text-base tabular-nums">
          {usage.used} of {usage.limit}
          {usage.basis !== "total" && " this period"}
        </p>
        {usage.basis !== "total" && usage.startsAgainAt && (
          <p className="text-sm text-muted-foreground">
            Starts again on {formatDay(usage.startsAgainAt)}.
          </p>
        )}
      </div>
    </SettingsRow>
  );
}

function formatDay(date: Date) {
  return new Date(date).toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
