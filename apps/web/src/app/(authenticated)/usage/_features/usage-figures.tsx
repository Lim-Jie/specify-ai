import { InfoTip } from "@/app/_components/info-tip.client";
import {
  describeUnpriced,
  formatCost,
  formatTokens,
  formatUsd,
} from "@/app/_domains/voice/_helpers/format-usage";
import type { TokenUsageSummary } from "@/app/_domains/voice/_helpers/summarize-token-usage";
import { Progress } from "@workspace/ui/components/progress";
import { cn } from "@workspace/ui/lib/utils";
import type { ReactNode } from "react";
import type { GetUsageLimitsOutput } from "../_services/get-usage-limits";

type UsageFiguresProps = {
  usage: TokenUsageSummary;
  /** Null for a past month, which no limit caps. */
  limits: GetUsageLimitsOutput | null;
};

/** The month's three totals, each beside the limit that caps it. */
export function UsageFigures({ usage, limits }: UsageFiguresProps) {
  const month = limits?.month;

  return (
    <dl className="grid divide-y border-y sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      <Figure
        label={
          <>
            Estimated cost
            <InfoTip label="How the cost is estimated">
              Each answer&apos;s cost at the prices of its provider&apos;s API,
              in US dollars. On a subscription, it is what an API key would have
              cost.
            </InfoTip>
          </>
        }
        value={formatCost(usage)}
        detail={describeUnpriced(usage)}
        limit={
          month &&
          limits.limits.costUsd !== null && {
            name: "Estimated cost",
            used: month.used.costUsd,
            cap: limits.limits.costUsd,
            format: formatUsd,
          }
        }
      />
      <Figure
        label="Tokens in"
        value={formatTokens(usage.inputTokens)}
        detail={
          usage.cachedInputTokens > 0 &&
          `${formatTokens(usage.cachedInputTokens)} from cache`
        }
        limit={
          month &&
          limits.limits.inputTokens !== null && {
            name: "Tokens in",
            used: month.used.inputTokens,
            cap: limits.limits.inputTokens,
            format: formatTokens,
          }
        }
      />
      <Figure
        label="Tokens out"
        value={formatTokens(usage.outputTokens)}
        limit={
          month &&
          limits.limits.outputTokens !== null && {
            name: "Tokens out",
            used: month.used.outputTokens,
            cap: limits.limits.outputTokens,
            format: formatTokens,
          }
        }
      />
    </dl>
  );
}

type Limit = {
  name: string;
  /** Counted the way the limit is enforced, by the server. */
  used: number;
  cap: number;
  format: (amount: number) => string;
};

type FigureProps = {
  label: ReactNode;
  value: string;
  detail?: string | false | null;
  limit?: Limit | false | null;
};

function Figure({ label, value, detail, limit }: FigureProps) {
  return (
    <div className="flex flex-col gap-1 py-4 sm:px-6 sm:first:pl-0">
      <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
        {label}
      </dt>
      <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
      {detail && (
        <dd className="text-xs text-muted-foreground tabular-nums">{detail}</dd>
      )}
      {limit && <LimitLine limit={limit} />}
    </div>
  );
}

type LimitLineProps = {
  limit: Limit;
};

function LimitLine({ limit: { name, used, cap, format } }: LimitLineProps) {
  // Floored, so 100% shows only once the limit is reached.
  const percent = Math.floor((used / cap) * 100);
  const isReached = used >= cap;

  return (
    <dd className="mt-2 flex flex-col gap-1.5">
      <Progress
        value={Math.min(100, percent)}
        className={cn(
          "h-1.5",
          isReached && "[&>[data-slot=progress-indicator]]:bg-destructive",
        )}
        aria-label={`${name} limit used`}
      />
      <span
        className={cn(
          "text-xs tabular-nums",
          isReached ? "text-destructive" : "text-muted-foreground",
        )}
      >
        {percent}% of {format(cap)} limit
      </span>
    </dd>
  );
}
