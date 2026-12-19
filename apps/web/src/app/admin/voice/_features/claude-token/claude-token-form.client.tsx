"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ActionButton } from "@workspace/ui/components/action-button";
import { CopyableText } from "@workspace/ui/components/copyable-text";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { PasswordInput } from "@workspace/ui/components/password-input";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  type UpdateClaudeTokenInput,
  UpdateClaudeTokenSchema,
} from "../../_services/update-claude-token.schema";

type ClaudeTokenFormProps = {
  hasToken: boolean;
};

export function ClaudeTokenForm({ hasToken }: ClaudeTokenFormProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const form = useForm<UpdateClaudeTokenInput>({
    resolver: zodResolver(UpdateClaudeTokenSchema),
    defaultValues: { token: "" },
  });

  const updateToken = useMutation(
    trpc.admin.voice.updateToken.mutationOptions({
      onSuccess: async () => {
        form.reset();
        await queryClient.invalidateQueries({
          queryKey: trpc.admin.voice.getSettings.queryKey(),
        });
        toast.success("Token saved.");
      },
      onError: (error) => {
        toast.error(error.message);
      },
    }),
  );

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((data) => updateToken.mutate(data))}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-2 text-sm">
          <p>
            On a computer where you are signed in to Claude, run this command.
            Then paste the token it prints.
          </p>
          <CopyableText className="w-fit rounded-md bg-muted px-3 py-1.5 font-mono text-sm">
            claude setup-token
          </CopyableText>
        </div>
        <FormField
          control={form.control}
          name="token"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{hasToken ? "New token" : "Token"}</FormLabel>
              <FormControl>
                <PasswordInput
                  autoComplete="off"
                  placeholder="sk-ant-oat01-..."
                  disabled={updateToken.isPending}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <ActionButton pending={updateToken.isPending} className="self-end">
          {hasToken ? "Replace token" : "Save token"}
        </ActionButton>
      </form>
    </Form>
  );
}
