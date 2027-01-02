"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ActionButton } from "@workspace/ui/components/action-button";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { PasswordInput } from "@workspace/ui/components/password-input";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  type CreateSlackConnectionInput,
  CreateSlackConnectionSchema,
} from "../../_services/create-slack-connection.schema";

type SlackTokenFormProps = {
  isReconnect: boolean;
};

export function SlackTokenForm({ isReconnect }: SlackTokenFormProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const form = useForm<CreateSlackConnectionInput>({
    resolver: zodResolver(CreateSlackConnectionSchema),
    defaultValues: { botToken: "" },
  });

  const createConnection = useMutation(
    trpc.authenticated.integrations.slack.createConnection.mutationOptions({
      onSuccess: async ({ teamName }) => {
        form.reset();
        // A project's settings read the same connection and its channels.
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey:
              trpc.authenticated.integrations.slack.getInstallation.queryKey(),
          }),
          queryClient.invalidateQueries({
            queryKey: trpc.authenticated.projects.slack.pathKey(),
          }),
        ]);
        toast.success(
          isReconnect ? `${teamName} reconnected.` : `${teamName} connected.`,
        );
      },
    }),
  );

  return (
    <Form {...form}>
      <form
        method="post"
        onSubmit={form.handleSubmit((data) => createConnection.mutate(data))}
        className="flex flex-col gap-4"
      >
        {createConnection.error && (
          <Alert variant="destructive">
            <AlertTitle>Slack is not connected</AlertTitle>
            <AlertDescription>
              {createConnection.error.message}
            </AlertDescription>
          </Alert>
        )}
        <FormField
          control={form.control}
          name="botToken"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Bot User OAuth Token</FormLabel>
              <FormControl>
                <PasswordInput
                  autoComplete="off"
                  placeholder="xoxb-..."
                  disabled={createConnection.isPending}
                  {...field}
                />
              </FormControl>
              <FormDescription>
                Specify checks it with Slack, then stores it encrypted.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <ActionButton
          pending={createConnection.isPending}
          className="self-start"
        >
          {isReconnect ? "Reconnect Slack" : "Connect Slack"}
        </ActionButton>
      </form>
    </Form>
  );
}
