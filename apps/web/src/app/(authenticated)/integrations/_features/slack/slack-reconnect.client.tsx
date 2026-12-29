"use client";

import { describeSlackError } from "@/app/_domains/integration/_helpers/slack/describe-slack-error";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { AlertTriangle } from "lucide-react";
import type { GetSlackInstallationOutput } from "../../_services/get-slack-installation";
import type { GetSlackSetUpOutput } from "../../_services/get-slack-set-up";
import { SlackConnectOptions } from "./slack-connect-options.client";
import { SlackReturnNotice } from "./slack-return-notice.client";

type SlackReconnectProps = {
  installation: NonNullable<GetSlackInstallationOutput>;
  setUp: GetSlackSetUpOutput;
};

/** A connection Slack refuses: why, and the way back. */
export function SlackReconnect({ installation, setUp }: SlackReconnectProps) {
  const { healthIssue, teamName } = installation;

  return (
    <div className="flex flex-col gap-4">
      <Alert variant="destructive">
        <AlertTriangle />
        <AlertTitle>Reconnection required</AlertTitle>
        <AlertDescription>
          {healthIssue && <p>{describeSlackError(healthIssue)}</p>}
          <p>No message is sent to Slack until you reconnect.</p>
        </AlertDescription>
      </Alert>
      <SlackReturnNotice />
      <p className="text-sm text-muted-foreground">
        Choose {teamName} again to keep the channels of your projects. With
        another workspace, each project needs a new channel.
      </p>
      <SlackConnectOptions setUp={setUp} isReconnect />
    </div>
  );
}
