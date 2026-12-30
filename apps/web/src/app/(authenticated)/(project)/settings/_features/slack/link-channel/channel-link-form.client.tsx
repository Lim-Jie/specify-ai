"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ActionButton } from "@workspace/ui/components/action-button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import { useForm } from "react-hook-form";
import {
  type LinkSlackChannelInput,
  LinkSlackChannelSchema,
} from "../../../_services/link-slack-channel.schema";
import { useLinkSlackChannel } from "./use-link-slack-channel";

type ChannelLinkFormProps = {
  projectId: string;
};

/** The way to a channel that is not in the list. */
export function ChannelLinkForm({ projectId }: ChannelLinkFormProps) {
  const form = useForm<LinkSlackChannelInput>({
    resolver: zodResolver(LinkSlackChannelSchema),
    defaultValues: { projectId, channel: "" },
  });
  const linkChannel = useLinkSlackChannel(projectId);

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((data) =>
          linkChannel.mutate(data, {
            onSuccess: () => form.reset(),
            onError: (error) =>
              form.setError("channel", { message: error.message }),
          }),
        )}
      >
        <FormField
          control={form.control}
          name="channel"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Not in the list? Paste its link or ID</FormLabel>
              <div className="flex gap-2">
                <FormControl>
                  <Input
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="https://acme.slack.com/archives/C012AB3CD"
                    disabled={linkChannel.isPending}
                    {...field}
                  />
                </FormControl>
                <ActionButton variant="outline" pending={linkChannel.isPending}>
                  Use channel
                </ActionButton>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
      </form>
    </Form>
  );
}
