"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { isCloud } from "@/utils/environment/env";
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
import {
  type ClaudeStatusLine,
  describeClaudeStatus,
} from "../_helpers/describe-claude-status";

// The connection is set up in one place only.
const CLAUDE_CONNECTION_PAGE = "/account/settings#claude-connection";

const ICONS: Record<ClaudeStatusLine["icon"], React.ReactNode> = {
  apiKey: <ClaudeIcon />,
  subscription: <ClaudeCodeIcon />,
  noKey: <KeyRound />,
  warning: <AlertTriangle />,
};

type ClaudeStatusProps = {
  organizationId: string;
};

/**
 * What the voice assistant runs on, in one line. It asks for attention only
 * when something has to be done in Account settings.
 */
export function ClaudeStatus({ organizationId }: ClaudeStatusProps) {
  const trpc = useTRPC();
  const { data: connection } = useQuery(
    trpc.authenticated.account.claudeConnection.get.queryOptions({
      organizationId,
    }),
  );
  // The projects matter more: the line only shows once it has something to say.
  if (!connection) return null;

  const status = describeClaudeStatus({ connection, isCloud: isCloud() });

  return (
    <Item
      variant="outline"
      size="sm"
      className={cn(status.needsAction && "border-amber-500/40 bg-amber-500/5")}
    >
      <ItemMedia
        variant="icon"
        className={cn(status.needsAction && "text-amber-600")}
      >
        {ICONS[status.icon]}
      </ItemMedia>
      <ItemContent>
        <ItemTitle>
          {status.title}
          {status.plan && <Badge variant="secondary">{status.plan}</Badge>}
        </ItemTitle>
        <ItemDescription className="line-clamp-none">
          {status.description}
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button
          asChild
          size="sm"
          variant={status.needsAction ? "default" : "outline"}
        >
          <Link href={CLAUDE_CONNECTION_PAGE}>{status.action}</Link>
        </Button>
      </ItemActions>
    </Item>
  );
}
