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
import { LinearIcon } from "@workspace/ui/components/icons/linear-icon";
import { PasswordInput } from "@workspace/ui/components/password-input";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ServiceSetUp } from "../../_components/service-set-up";
import {
  type AddLinearApiKeyInput,
  AddLinearApiKeySchema,
} from "../../_services/add-linear-api-key.schema";
import { LINEAR_API_KEYS_URL } from "./linear-api-keys-url";

type LinearApiKeyFormProps = {
  submitLabel: string;
};

/** How to make a key at Linear, and the field to paste it in. */
export function LinearApiKeyForm({ submitLabel }: LinearApiKeyFormProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const form = useForm<AddLinearApiKeyInput>({
    resolver: zodResolver(AddLinearApiKeySchema),
    defaultValues: { apiKey: "" },
  });

  const addKey = useMutation(
    trpc.authenticated.integrations.linear.addApiKey.mutationOptions({
      onSuccess: async ({ workspaceName }) => {
        form.reset();
        await Promise.all([
          queryClient.invalidateQueries(
            trpc.authenticated.integrations.linear.pathFilter(),
          ),
          queryClient.invalidateQueries(
            trpc.authenticated.projects.linear.pathFilter(),
          ),
        ]);
        toast.success(`${workspaceName} connected.`);
      },
    }),
  );

  return (
    <Form {...form}>
      <form
        method="post"
        onSubmit={form.handleSubmit((data) => addKey.mutate(data))}
      >
        <ServiceSetUp
          explanation={
            <ol className="flex list-decimal flex-col gap-1.5 pl-5">
              <li>
                Open{" "}
                <a
                  href={LINEAR_API_KEYS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-foreground underline underline-offset-4"
                >
                  Security &amp; access
                </a>{" "}
                in your Linear settings.
              </li>
              <li>
                Create a personal API key with full access, or with the
                permissions Read and Create and update issues. It can be limited
                to the teams you want to link.
              </li>
              <li>
                Paste the key here. It is checked with Linear, then stored
                encrypted.
              </li>
            </ol>
          }
        >
          {addKey.error && (
            <Alert variant="destructive">
              <AlertTitle>Linear was not connected</AlertTitle>
              <AlertDescription>{addKey.error.message}</AlertDescription>
            </Alert>
          )}
          <FormField
            control={form.control}
            name="apiKey"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Linear API key</FormLabel>
                <FormControl>
                  <PasswordInput
                    autoComplete="off"
                    disabled={addKey.isPending}
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  Issues will appear in Linear under the name of the person
                  whose key this is.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <ActionButton pending={addKey.isPending} className="self-start">
            {!addKey.isPending && <LinearIcon aria-hidden />}
            {submitLabel}
          </ActionButton>
        </ServiceSetUp>
      </form>
    </Form>
  );
}
