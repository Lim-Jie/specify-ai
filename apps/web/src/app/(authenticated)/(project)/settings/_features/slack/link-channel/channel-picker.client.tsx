"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Label } from "@workspace/ui/components/label";
import { Skeleton } from "@workspace/ui/components/skeleton";
import type { GetProjectSlackLinkOutput } from "../../../_services/get-project-slack-link";
import type { ListSlackChannelsOutput } from "../../../_services/list-slack-channels";
import { ChannelCombobox } from "./channel-combobox.client";
import { ChannelLinkForm } from "./channel-link-form.client";

const INPUT_ID = "slack-channel";
const HINT_ID = "slack-channel-hint";

type ChannelPickerProps = {
  projectId: string;
  link: GetProjectSlackLinkOutput;
};

export function ChannelPicker({ projectId, link }: ChannelPickerProps) {
  const trpc = useTRPC();

  const channelsQuery = useQuery(
    trpc.authenticated.projects.slack.listChannels.queryOptions({ projectId }),
  );

  const linked = link && { id: link.channelId, name: link.channelName };
  const linkedLine = linked && (
    <p className="text-sm">Linked to #{linked.name}.</p>
  );

  return (
    <div className="flex flex-col gap-4">
      {matchQueryStatus(channelsQuery, {
        Loading: <Skeleton className="h-24 w-full" />,
        Errored: (error) => (
          <div className="flex flex-col gap-2">
            {linkedLine}
            <Alert variant="destructive">
              <AlertTitle>Failed to load the channels</AlertTitle>
              <AlertDescription>{getErrorMessage(error)}</AlertDescription>
            </Alert>
          </div>
        ),
        dataKey: "channels",
        Empty: (
          <div className="flex flex-col gap-2">
            {linkedLine}
            <p className="text-sm text-muted-foreground">
              Slack lists no channel for this workspace.
            </p>
          </div>
        ),
        Success: ({ data: { channels, isComplete, includesPrivate } }) => (
          <div className="flex flex-col gap-2">
            <Label htmlFor={INPUT_ID} className="text-sm">
              Notification channel
            </Label>
            <ChannelCombobox
              projectId={projectId}
              channels={channels}
              linked={linked}
              inputId={INPUT_ID}
              hintId={HINT_ID}
            />
            <p id={HINT_ID} className="text-sm text-muted-foreground">
              {describeList({ isComplete, includesPrivate })}
            </p>
          </div>
        ),
      })}
      <ChannelLinkForm projectId={projectId} />
    </div>
  );
}

function describeList({
  isComplete,
  includesPrivate,
}: Pick<ListSlackChannelsOutput, "isComplete" | "includesPrivate">) {
  const privateChannels = includesPrivate
    ? "A private channel is listed once you type /invite @Specify in it."
    : "Private channels are not listed. To use one, disconnect Slack, then connect it with a bot token.";
  return isComplete
    ? privateChannels
    : `This workspace has more channels than are listed. ${privateChannels}`;
}
