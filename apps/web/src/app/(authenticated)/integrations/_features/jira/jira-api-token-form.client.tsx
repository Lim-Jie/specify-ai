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
import { Input } from "@workspace/ui/components/input";
import { PasswordInput } from "@workspace/ui/components/password-input";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { ServiceSetUp } from "../../_components/service-set-up";
import {
  type SubmitJiraApiTokenInput,
  SubmitJiraApiTokenSchema,
} from "../../_services/submit-jira-api-token.schema";
import { JiraApiTokensLink } from "./jira-api-tokens-link";

type JiraApiTokenFormProps = {
  /** The connection whose token is replaced, if there is one. */
  current?: { siteHost: string; accountEmail: string | null };
  submitLabel: string;
};

export function JiraApiTokenForm({
  current,
  submitLabel,
}: JiraApiTokenFormProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const form = useForm<
    z.input<typeof SubmitJiraApiTokenSchema>,
    unknown,
    SubmitJiraApiTokenInput
  >({
    resolver: zodResolver(SubmitJiraApiTokenSchema),
    defaultValues: {
      siteAddress: current?.siteHost ?? "",
      email: current?.accountEmail ?? "",
      apiToken: "",
    },
  });

  const submitToken = useMutation(
    trpc.authenticated.integrations.jira.submitApiToken.mutationOptions({
      onSuccess: async () => {
        form.resetField("apiToken");
        await queryClient.invalidateQueries(
          trpc.authenticated.integrations.jira.pathFilter(),
        );
        toast.success(current ? "API token replaced." : "Jira connected.");
      },
    }),
  );

  return (
    <Form {...form}>
      <form
        method="post"
        onSubmit={form.handleSubmit((data) => submitToken.mutate(data))}
      >
        <ServiceSetUp
          explanation={
            <ol className="flex list-decimal flex-col gap-1.5 pl-5">
              <li>
                Open{" "}
                <JiraApiTokensLink>
                  API tokens in your Atlassian account
                </JiraApiTokensLink>{" "}
                and choose Create API token with scopes.
              </li>
              <li>Name it, set its expiry date and choose Jira.</li>
              <li>
                Select the scopes <Scope>read:jira-work</Scope>,{" "}
                <Scope>write:jira-work</Scope> and <Scope>read:jira-user</Scope>
                .
              </li>
              <li>Create the token, then paste it here.</li>
            </ol>
          }
        >
          {submitToken.error && (
            <Alert variant="destructive">
              <AlertTitle>Jira was not connected</AlertTitle>
              <AlertDescription>{submitToken.error.message}</AlertDescription>
            </Alert>
          )}

          <FormField
            control={form.control}
            name="siteAddress"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Site address</FormLabel>
                <FormControl>
                  <Input
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="acme.atlassian.net"
                    disabled={submitToken.isPending}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Account email</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    autoComplete="off"
                    placeholder="specify@acme.com"
                    disabled={submitToken.isPending}
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  Of the Atlassian account that created the token.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="apiToken"
            render={({ field }) => (
              <FormItem>
                <FormLabel>API token</FormLabel>
                <FormControl>
                  <PasswordInput
                    autoComplete="off"
                    disabled={submitToken.isPending}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <ActionButton pending={submitToken.isPending} className="self-start">
            {submitLabel}
          </ActionButton>
        </ServiceSetUp>
      </form>
    </Form>
  );
}

type ScopeProps = { children: string };

function Scope({ children }: ScopeProps) {
  return (
    <code className="font-mono whitespace-nowrap text-foreground">
      {children}
    </code>
  );
}
