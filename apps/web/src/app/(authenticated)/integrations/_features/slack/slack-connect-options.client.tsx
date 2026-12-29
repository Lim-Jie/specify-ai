"use client";

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Button } from "@workspace/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@workspace/ui/components/collapsible";
import { SlackIcon } from "@workspace/ui/components/icons/slack-icon";
import type { GetSlackSetUpOutput } from "../../_services/get-slack-set-up";
import { SlackTokenSteps } from "./slack-token-steps.client";

type SlackConnectOptionsProps = {
  setUp: GetSlackSetUpOutput;
  /** Whether a connection that stopped working is replaced. */
  isReconnect?: boolean;
};

/** The ways this person can connect Slack, or what stands in the way. */
export function SlackConnectOptions({
  setUp,
  isReconnect = false,
}: SlackConnectOptionsProps) {
  if (!setUp.canConnect) {
    return (
      <p className="text-sm text-muted-foreground">
        An owner or admin of this organization can connect Slack.
      </p>
    );
  }

  if (!setUp.isInPlan) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">
          Slack is available on paid plans.
        </p>
        <Button className="w-fit" asChild>
          <a href="/account/billing">Upgrade your plan</a>
        </Button>
      </div>
    );
  }

  if (!setUp.canStoreToken) {
    return (
      <Alert>
        <AlertTitle>This server cannot store a Slack token yet</AlertTitle>
        <AlertDescription>
          Set SLACK_TOKEN_ENCRYPTION_KEY or VOICE_TOKEN_ENCRYPTION_KEY in the
          environment of this server, then restart it.
        </AlertDescription>
      </Alert>
    );
  }

  if (!setUp.isOAuthAvailable) {
    return <SlackTokenSteps isReconnect={isReconnect} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <Button asChild>
        <a href="/api/slack/install">
          <SlackIcon aria-hidden className="size-4" />
          {isReconnect ? "Reconnect to Slack" : "Add to Slack"}
        </a>
      </Button>
      <Collapsible className="flex flex-col gap-4">
        <CollapsibleTrigger asChild>
          <Button variant="ghost" size="sm" className="self-start">
            Use a bot token instead
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SlackTokenSteps isReconnect={isReconnect} />
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
