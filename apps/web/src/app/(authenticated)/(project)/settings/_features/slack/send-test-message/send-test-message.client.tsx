"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ActionButton } from "@workspace/ui/components/action-button";
import { cn } from "@workspace/ui/lib/utils";

type SendTestMessageProps = {
  projectId: string;
};

/** The proof that the channel works, with the answer in words beside it. */
export function SendTestMessage({ projectId }: SendTestMessageProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const sendTest = useMutation(
    trpc.authenticated.projects.slack.sendTestMessage.mutationOptions({
      // Either answer may change what is known of the channel or of the
      // connection.
      onSettled: () =>
        Promise.all([
          queryClient.invalidateQueries({
            queryKey: trpc.authenticated.projects.slack.getLink.queryKey({
              projectId,
            }),
          }),
          queryClient.invalidateQueries({
            queryKey:
              trpc.authenticated.integrations.slack.getInstallation.queryKey(),
          }),
        ]),
    }),
  );

  return (
    <div className="flex flex-col gap-2">
      <ActionButton
        type="button"
        variant="outline"
        size="sm"
        className="w-fit"
        pending={sendTest.isPending}
        onClick={() => sendTest.mutate({ projectId })}
      >
        Send test message
      </ActionButton>
      <p
        role="status"
        className={cn(
          "text-sm empty:hidden",
          sendTest.isError ? "text-destructive" : "text-muted-foreground",
        )}
      >
        {sendTest.isSuccess &&
          `The test message was sent to #${sendTest.data.channelName}.`}
        {sendTest.isError && sendTest.error.message}
      </p>
    </div>
  );
}
