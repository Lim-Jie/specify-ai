"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { isCloud } from "@/utils/environment/env";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { ClaudeCodeIcon } from "@workspace/ui/components/icons/claude-code-icon";
import { ClaudeIcon } from "@workspace/ui/components/icons/claude-icon";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@workspace/ui/components/item";
import { cn } from "@workspace/ui/lib/utils";
import { AlertTriangle, KeyRound } from "lucide-react";
import Link from "next/link";
import { CONSOLE_GRID } from "../_components/console-grid";
import {
  type ClaudeStatusLine,
  describeClaudeStatus,
} from "../_helpers/describe-claude-status";
import { ClaudeStatusSkeleton } from "./console-skeleton";

// The connection is set up in one place only.
const CLAUDE_CONNECTION_PAGE = "/account/settings#claude-connection";

const AMBER_ICON = "text-amber-700 dark:text-amber-300";

const ICONS: Record<ClaudeStatusLine["icon"], React.ReactNode> = {
  apiKey: <ClaudeIcon />,
  subscription: <ClaudeCodeIcon />,
  noKey: <KeyRound />,
  warning: <AlertTriangle className={AMBER_ICON} />,
};

type ClaudeStatusProps = {
  organizationId: string;
};

/**
 * What the voice assistant runs on, in a card as wide as a Project's. It is
 * tinted only while Claude has to be connected, in Account settings.
 */
export function ClaudeStatus({ organizationId }: ClaudeStatusProps) {
  const trpc = useTRPC();
  const connectionQuery = useQuery(
    trpc.authenticated.account.claudeConnection.get.queryOptions({
      organizationId,
    }),
  );

  return matchQueryStatus(connectionQuery, {
    Loading: <ClaudeStatusSkeleton />,
    Errored: (error) => (
      <ClaudeStatusCard
        icon="warning"
        title="Failed to load the Claude connection"
        description={getErrorMessage(error)}
        action="Manage"
        needsAction={false}
      />
    ),
    Empty: <ClaudeStatusSkeleton />,
    Success: ({ data: connection }) => (
      <ClaudeStatusCard
        {...describeClaudeStatus({ connection, isCloud: isCloud() })}
      />
    ),
  });
}

function ClaudeStatusCard({
  icon,
  title,
  plan,
  description,
  action,
  needsAction,
}: ClaudeStatusLine) {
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
          {ICONS[icon]}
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
            <Link href={CLAUDE_CONNECTION_PAGE}>{action}</Link>
          </Button>
        </ItemActions>
      </Item>
    </div>
  );
}
