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
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@workspace/ui/components/combobox";
import { Label } from "@workspace/ui/components/label";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { toast } from "sonner";
import type { GetProjectSlackLinkOutput } from "../../../_services/get-project-slack-link";
import type { ListSlackChannelsOutput } from "../../../_services/list-slack-channels";
import { ChannelLinkForm } from "./channel-link-form.client";
import { useLinkSlackChannel } from "./use-link-slack-channel";

const INPUT_ID = "slack-channel";
// Enough to scroll through. The rest is found by typing.
const SHOWN_CHANNELS = 100;

type Channel = ListSlackChannelsOutput["channels"][number];

type ChannelPickerProps = {
  projectId: string;
  link: GetProjectSlackLinkOutput;
};

export function ChannelPicker({ projectId, link }: ChannelPickerProps) {
  const trpc = useTRPC();
  const linkChannel = useLinkSlackChannel(projectId);

  const channelsQuery = useQuery(
    trpc.authenticated.projects.slack.listChannels.queryOptions({ projectId }),
  );

  // Always shown, since a private or a late channel is not in the list.
  const selected: Channel | null = link
    ? { id: link.channelId, name: link.channelName }
    : null;

  const linkedLine = selected && (
    <p className="text-sm">Linked to #{selected.name}.</p>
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
            <Combobox
              items={channels}
              limit={SHOWN_CHANNELS}
              // The choice shows while it is checked, and goes when refused.
              value={
                linkChannel.isPending
                  ? (channels.find(
                      ({ id }) => id === linkChannel.variables.channel,
                    ) ?? selected)
                  : selected
              }
              disabled={linkChannel.isPending}
              itemToStringLabel={(channel: Channel) => `#${channel.name}`}
              isItemEqualToValue={(a: Channel, b: Channel) => a.id === b.id}
              onValueChange={(channel: Channel | null) => {
                if (!channel || channel.id === selected?.id) return;
                linkChannel.mutate(
                  { projectId, channel: channel.id },
                  { onError: (error) => toast.error(error.message) },
                );
              }}
            >
              <ComboboxInput
                id={INPUT_ID}
                placeholder="Search channels"
                className="w-full"
                aria-describedby={`${INPUT_ID}-hint`}
              />
              <ComboboxContent>
                <ComboboxEmpty>No channel found.</ComboboxEmpty>
                <ComboboxList>
                  {(channel: Channel) => (
                    <ComboboxItem key={channel.id} value={channel}>
                      <span className="truncate">#{channel.name}</span>
                    </ComboboxItem>
                  )}
                </ComboboxList>
              </ComboboxContent>
            </Combobox>
            <p
              id={`${INPUT_ID}-hint`}
              className="text-sm text-muted-foreground"
            >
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
