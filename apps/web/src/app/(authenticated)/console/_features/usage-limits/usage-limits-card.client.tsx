"use client";

import { formatBillingPeriod } from "@/app/_domains/voice/_helpers/billing-periods";
import {
  formatTokens,
  formatUsd,
} from "@/app/_domains/voice/_helpers/format-usage";
import type { UsageLimits } from "@/app/_domains/voice/_helpers/usage-limits";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Badge } from "@workspace/ui/components/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import { Progress } from "@workspace/ui/components/progress";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { cn } from "@workspace/ui/lib/utils";
import type { GetUsageLimitsOutput } from "../../_services/get-usage-limits";
import { UsageLimitsDialog } from "./usage-limits-dialog.client";

type UsageLimitsCardProps = {
  organizationId: string;
};

export function UsageLimitsCard({ organizationId }: UsageLimitsCardProps) {
  const trpc = useTRPC();
  const limitsQuery = useQuery(
    trpc.authenticated.console.getLimits.queryOptions({ organizationId }),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Usage limits</CardTitle>
        <CardDescription>
          Once a limit is reached, the voice assistant stops for every project
          in this organization until the next billing month. An answer under way
          can go a little over.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {matchQueryStatus(limitsQuery, {
          Loading: (
            <div className="flex flex-col gap-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ),
          Errored: (error) => (
            <Alert variant="destructive">
              <AlertTitle>Failed to load the usage limits</AlertTitle>
              <AlertDescription>{getErrorMessage(error)}</AlertDescription>
            </Alert>
          ),
          Empty: (
            <p className="text-sm text-muted-foreground">
              The usage limits are unavailable.
            </p>
          ),
          Success: ({ data }) => (
            <UsageLimitsDetails
              organizationId={organizationId}
              details={data}
            />
          ),
        })}
      </CardContent>
    </Card>
  );
}

type UsageLimitsDetailsProps = {
  organizationId: string;
  details: GetUsageLimitsOutput;
};

function UsageLimitsDetails({
  organizationId,
  details: { limits, month, canUpdate },
}: UsageLimitsDetailsProps) {
  return (
    <div className="flex flex-col gap-6">
      {month ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-muted-foreground">
              {formatBillingPeriod(month.period)}
            </span>
            {month.isReached && (
              <Badge variant="destructive">Limit reached</Badge>
            )}
          </div>
          {LIMIT_ROWS.map(({ key, label, format }) => (
            <LimitRow
              key={key}
              label={label}
              used={month.used[key]}
              limit={limits[key]}
              format={format}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <span className="font-medium">No limits set</span>
          <span className="text-sm text-muted-foreground">
            This organization&apos;s usage has no monthly cap.
          </span>
        </div>
      )}
      {canUpdate ? (
        <div>
          <UsageLimitsDialog organizationId={organizationId} limits={limits} />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Only owners and admins can change them.
        </p>
      )}
    </div>
  );
}

const LIMIT_ROWS: {
  key: keyof UsageLimits;
  label: string;
  format: (amount: number) => string;
}[] = [
  { key: "costUsd", label: "Cost", format: formatUsd },
  { key: "inputTokens", label: "Tokens in", format: formatTokens },
  { key: "outputTokens", label: "Tokens out", format: formatTokens },
];

type LimitRowProps = {
  label: string;
  used: number;
  limit: number | null;
  format: (amount: number) => string;
};

function LimitRow({ label, used, limit, format }: LimitRowProps) {
  const isReached = limit !== null && used >= limit;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground tabular-nums">
          {limit === null
            ? `${format(used)}, no limit`
            : `${format(used)} of ${format(limit)}`}
        </span>
      </div>
      {limit !== null && (
        <Progress
          value={Math.min(100, (used / limit) * 100)}
          aria-label={`${label} used`}
          className={cn(
            isReached && "[&>[data-slot=progress-indicator]]:bg-destructive",
          )}
        />
      )}
    </div>
  );
}
