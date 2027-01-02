"use client";

import type { GetSlackSetUpOutput } from "../../_services/get-slack-set-up";
import { SlackConnectOptions } from "./slack-connect-options.client";
import { SlackReturnNotice } from "./slack-return-notice.client";

type SlackNotConnectedProps = {
  setUp: GetSlackSetUpOutput;
};

export function SlackNotConnected({ setUp }: SlackNotConnectedProps) {
  return (
    <div className="flex flex-col gap-4">
      <SlackReturnNotice />
      <p className="max-w-2xl text-sm text-muted-foreground">
        No Slack workspace connected. Connect one to get a message in a channel
        when feedback arrives. The message is updated when the status changes.
      </p>
      <SlackConnectOptions setUp={setUp} />
    </div>
  );
}
