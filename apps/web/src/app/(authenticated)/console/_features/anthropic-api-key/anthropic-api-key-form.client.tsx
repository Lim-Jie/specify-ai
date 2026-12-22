"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ActionButton } from "@workspace/ui/components/action-button";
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
  type UpdateAnthropicApiKeyInput,
  UpdateAnthropicApiKeySchema,
} from "../../_services/update-anthropic-api-key.schema";

const API_KEYS_URL = "https://platform.claude.com/settings/keys";

type AnthropicApiKeyFormProps = {
  organizationId: string;
  hasKey: boolean;
};

export function AnthropicApiKeyForm({
  organizationId,
  hasKey,
}: AnthropicApiKeyFormProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const form = useForm<UpdateAnthropicApiKeyInput>({
    resolver: zodResolver(UpdateAnthropicApiKeySchema),
    defaultValues: { organizationId, apiKey: "" },
  });

  const updateKey = useMutation(
    trpc.authenticated.console.updateAnthropicApiKey.mutationOptions({
      onSuccess: async () => {
        form.reset();
        await queryClient.invalidateQueries({
          queryKey: trpc.authenticated.console.getAnthropicApiKey.queryKey({
            organizationId,
          }),
        });
        toast.success("API key saved.");
      },
      onError: (error) => {
        toast.error(error.message);
      },
    }),
  );

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((data) => updateKey.mutate(data))}
        className="flex flex-col gap-4"
      >
        <FormField
          control={form.control}
          name="apiKey"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{hasKey ? "New API key" : "API key"}</FormLabel>
              <FormControl>
                <PasswordInput
                  autoComplete="off"
                  placeholder="sk-ant-api03-..."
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
                , under API keys.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <ActionButton pending={updateKey.isPending} className="self-end">
          {hasKey ? "Replace key" : "Save key"}
        </ActionButton>
      </form>
    </Form>
  );
}
