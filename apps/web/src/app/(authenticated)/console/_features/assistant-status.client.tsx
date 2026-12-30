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
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@workspace/ui/components/item";
import { cn } from "@workspace/ui/lib/utils";
import { AlertTriangle, KeyRound, Server } from "lucide-react";
import Link from "next/link";
import { CONSOLE_GRID } from "../_components/console-grid";
import {
  type AssistantStatusLine,
  describeAssistantStatus,
} from "../_helpers/describe-assistant-status";
import { AssistantStatusSkeleton } from "./console-skeleton";

const AMBER_ICON = "text-amber-700 dark:text-amber-300";

type AssistantStatusProps = {
  organizationId: string;
};

/**
 * What the voice assistant runs on, in a card as wide as a Project's. It is
 * tinted only while something has to be connected, on the Integrations page.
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
    <div className={CONSOLE_GRID}>
      <Item
        variant="outline"
        size="sm"
        className={cn(
          "min-h-26 gap-y-1.5 rounded-[0.75rem] bg-card",
          needsAction && "border-amber-500/30 bg-amber-500/10",
        )}
      >
        <ItemMedia
          variant="icon"
          className={cn(
            "group-has-[[data-slot=item-description]]/item:translate-y-0 group-has-[[data-slot=item-description]]/item:self-center",
            needsAction && ["border-amber-500/30 bg-card", AMBER_ICON],
          )}
        >
          <StatusIcon icon={icon} />
        </ItemMedia>
        {/* Too narrow for this text beside it, the button takes its own line. */}
        <ItemContent className="basis-36">
          <ItemTitle className="flex-wrap gap-y-0">
            {title}
            {plan && <Badge variant="secondary">{plan}</Badge>}
          </ItemTitle>
          <ItemDescription className="line-clamp-none text-xs">
            {description}
          </ItemDescription>
        </ItemContent>
        <ItemActions className="ml-auto">
          <Button
            asChild
            size="sm"
            variant={needsAction ? "default" : "outline"}
          >
            <Link href={`/integrations#${anchor}`}>{action}</Link>
          </Button>
        </ItemActions>
      </Item>
    </div>
  );
}

type StatusIconProps = Pick<AssistantStatusLine, "icon">;

function StatusIcon({ icon }: StatusIconProps) {
  if (icon === "warning") return <AlertTriangle className={AMBER_ICON} />;
  if (icon === "server") return <Server />;
  if (icon === "none") return <KeyRound />;
  return <ConnectionIcon connection={icon} />;
}
