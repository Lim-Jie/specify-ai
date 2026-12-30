"use client";

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@workspace/ui/components/combobox";
import { useState } from "react";
import { toast } from "sonner";
import type { ListSlackChannelsOutput } from "../../../_services/list-slack-channels";
import { useLinkSlackChannel } from "./use-link-slack-channel";

// Enough to scroll through. The rest is found by typing.
const SHOWN_CHANNELS = 100;

type Channel = ListSlackChannelsOutput["channels"][number];

type ChannelComboboxProps = {
  projectId: string;
  channels: Channel[];
  /** The linked channel. A private or a late one is not among `channels`. */
  linked: Channel | null;
  inputId: string;
  hintId: string;
};

export function ChannelCombobox({
  projectId,
  channels,
  linked,
  inputId,
  hintId,
}: ChannelComboboxProps) {
  const linkChannel = useLinkSlackChannel(projectId);
  // Only what is being typed. The field shows the channel at any other time.
  const [search, setSearch] = useState<string | null>(null);

  // A choice shows while it is checked, and goes when it is refused.
  const chosen = linkChannel.isPending
    ? channels.find(({ id }) => id === linkChannel.variables.channel)
    : undefined;
  const shown = chosen ?? linked;

  return (
    <Combobox
      items={channels}
      limit={SHOWN_CHANNELS}
      value={shown}
      inputValue={search ?? (shown ? writeName(shown) : "")}
      onInputValueChange={(text, { reason }) =>
        setSearch(reason === "input-change" ? text : null)
      }
      disabled={linkChannel.isPending}
      itemToStringLabel={writeName}
      isItemEqualToValue={(a: Channel, b: Channel) => a.id === b.id}
      onValueChange={(channel: Channel | null) => {
        if (!channel || channel.id === linked?.id) return;
        linkChannel.mutate(
          { projectId, channel: channel.id },
          { onError: (error) => toast.error(error.message) },
        );
      }}
    >
      <ComboboxInput
        id={inputId}
        placeholder="Search channels"
        className="w-full"
        aria-describedby={hintId}
        onBlur={() => setSearch(null)}
      />
      <ComboboxContent>
        <ComboboxEmpty>No channel found.</ComboboxEmpty>
        <ComboboxList>
          {(channel: Channel) => (
            <ComboboxItem key={channel.id} value={channel}>
              <span className="truncate">{writeName(channel)}</span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

function writeName(channel: Channel) {
  return `#${channel.name}`;
}
