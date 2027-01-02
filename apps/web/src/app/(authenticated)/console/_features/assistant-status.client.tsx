"use client";

import { ConnectionIcon } from "@/app/_domains/voice/assistant-setup/connection-icon";
import { useAiReadiness } from "@/app/_domains/voice/assistant-setup/use-grok-status";
import type { GetAssistantSetupOutput } from "@/app/_domains/voice/_services/get-assistant-setup";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { cn } from "@workspace/ui/lib/utils";
import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import {
  type AssistantStatusLine,
  describeAssistantStatus,
} from "../_helpers/describe-assistant-status";
import { AssistantStatusSkeleton } from "./console-skeleton";

type AssistantStatusProps = {
  organizationId: string;
};

/**
 * What the voice assistant runs on, in one row. It is tinted only while
 * something has to be connected, on the Integrations page.
 */
export function AssistantStatus({ organizationId }: AssistantStatusProps) {
  const trpc = useTRPC();
  const setupQuery = useQuery(
    trpc.authenticated.integrations.assistant.getSetup.queryOptions({
      organizationId,
    }),
  );

  return matchQueryStatus(setupQuery, {
    Loading: <AssistantStatusSkeleton />,
    Errored: (error) => (
      <AssistantStatusCard
        icon="warning"
        title="Failed to load the voice assistant"
        description={getErrorMessage(error)}
        action="Manage"
        anchor="ai"
        needsAction={false}
      />
    ),
    Empty: <AssistantStatusSkeleton />,
    Success: ({ data: setup }) => (
      <KnownAssistantStatus organizationId={organizationId} setup={setup} />
    ),
  });
}

type KnownAssistantStatusProps = AssistantStatusProps & {
  setup: GetAssistantSetupOutput;
};

/** Only an assistant that runs on Grok waits for what its program says. */
function KnownAssistantStatus({
  organizationId,
  setup,
}: KnownAssistantStatusProps) {
  const { isChecking, isReady, grokSignIn } = useAiReadiness({
    organizationId,
    setup,
  });
  if (isChecking) return <AssistantStatusSkeleton />;

  const status = describeAssistantStatus(
    { ...setup, isAiReady: isReady },
    grokSignIn,
  );
  return <AssistantStatusCard {...status} />;
}

function AssistantStatusCard({
  icon,
  title,
  plan,
  description,
  action,
  anchor,
  needsAction,
}: AssistantStatusLine) {
  return (
    <section
      className={cn(
        "flex flex-col gap-x-10 gap-y-4 rounded-xl border bg-card p-6 md:min-h-24 md:flex-row md:items-center",
        needsAction && "border-warning/30 bg-warning/5",
      )}
    >
      <h2 className="shrink-0 text-lg font-semibold">Voice assistant</h2>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-base font-medium [&_svg]:size-4.5 [&_svg]:shrink-0">
          <StatusIcon icon={icon} />
          {title}
          {plan && <Badge variant="secondary">{plan}</Badge>}
        </p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <Button asChild variant="outline" className="self-start md:self-center">
        <Link href={`/integrations#${anchor}`}>{action}</Link>
      </Button>
    </section>
  );
}

type StatusIconProps = Pick<AssistantStatusLine, "icon">;

function StatusIcon({ icon }: StatusIconProps) {
  if (icon === "server") return null;
  if (icon === "warning" || icon === "none") {
    return <TriangleAlert aria-hidden className="text-warning" />;
  }
  return <ConnectionIcon connection={icon} />;
}
