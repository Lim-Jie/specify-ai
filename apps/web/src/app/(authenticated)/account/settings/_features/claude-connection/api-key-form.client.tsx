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
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  type UpdateAnthropicApiKeyInput,
  UpdateAnthropicApiKeySchema,
} from "../../_services/update-anthropic-api-key.schema";

const API_KEYS_URL = "https://platform.claude.com/settings/keys";

type ApiKeyFormProps = {
  organizationId: string;
  /** Whether a saved key is being replaced. */
  replaces: boolean;
  /** Shown beside the save button, such as a dialog's Cancel. */
  cancel?: ReactNode;
  onSaved?: () => void;
};

export function ApiKeyForm({
  organizationId,
  replaces,
  cancel,
  onSaved,
}: ApiKeyFormProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const form = useForm<UpdateAnthropicApiKeyInput>({
    resolver: zodResolver(UpdateAnthropicApiKeySchema),
    defaultValues: { organizationId, apiKey: "" },
  });

  const updateKey = useMutation(
    trpc.authenticated.account.claudeConnection.updateApiKey.mutationOptions({
      onSuccess: async () => {
        form.reset();
        await queryClient.invalidateQueries({
          queryKey: trpc.authenticated.account.claudeConnection.get.queryKey({
            organizationId,
          }),
        });
        toast.success(replaces ? "API key replaced." : "API key added.");
        onSaved?.();
      },
    }),
  );

  return (
    <Form {...form}>
      <form
        method="post"
        onSubmit={form.handleSubmit((data) => updateKey.mutate(data))}
        className="flex flex-col gap-4"
      >
        {updateKey.error && (
          <Alert variant="destructive">
            <AlertTitle>Failed to save the key</AlertTitle>
            <AlertDescription>{updateKey.error.message}</AlertDescription>
          </Alert>
        )}
        <FormField
          control={form.control}
          name="apiKey"
          render={({ field }) => (
            <FormItem>
              <FormLabel>API key</FormLabel>
              <FormControl>
                <PasswordInput
                  autoComplete="off"
                  placeholder="sk-ant-..."
                  disabled={updateKey.isPending}
                  {...field}
                />
              </FormControl>
              <FormDescription>
                Create one in the{" "}
                <a
                  href={API_KEYS_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-4 hover:text-foreground"
                >
                  Claude Console
                </a>
                , scoped to one workspace.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex justify-end gap-2">
          {cancel}
          <ActionButton pending={updateKey.isPending}>
            {replaces ? "Replace key" : "Add key"}
          </ActionButton>
        </div>
      </form>
    </Form>
  );
}
