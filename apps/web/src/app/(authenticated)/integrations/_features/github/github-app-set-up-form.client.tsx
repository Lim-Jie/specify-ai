"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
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
import { GithubIcon } from "@workspace/ui/components/icons/github-icon";
import { Input } from "@workspace/ui/components/input";
import { useForm } from "react-hook-form";
import {
  type CreateGitHubAppManifestInput,
  CreateGitHubAppManifestSchema,
} from "../../_services/create-github-app-manifest.schema";

type GitHubAppSetUpFormProps = {
  /** Organizations connected through an earlier App. */
  connectedOrganizations: number;
};

export function GitHubAppSetUpForm({
  connectedOrganizations,
}: GitHubAppSetUpFormProps) {
  const trpc = useTRPC();
  const form = useForm<CreateGitHubAppManifestInput>({
    resolver: zodResolver(CreateGitHubAppManifestSchema),
    defaultValues: { gitHubOrganization: "" },
  });
  const createManifest = useMutation(
    trpc.authenticated.integrations.github.createAppManifest.mutationOptions({
      onSuccess: postManifest,
    }),
  );

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((data) => createManifest.mutate(data))}
        className="flex flex-col gap-4"
      >
        {createManifest.error && (
          <Alert variant="destructive">
            <AlertTitle>Failed to start the setup</AlertTitle>
            <AlertDescription>{createManifest.error.message}</AlertDescription>
          </Alert>
        )}
        <FormField
          control={form.control}
          name="gitHubOrganization"
          render={({ field }) => (
            <FormItem>
              <FormLabel>GitHub organization (optional)</FormLabel>
              <FormControl>
                <Input
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="acme"
                  disabled={createManifest.isPending}
                  {...field}
                />
              </FormControl>
              <FormDescription>
                Leave it empty for your personal account. Only the account that
                owns the App can be connected.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        {connectedOrganizations > 0 && (
          <p className="text-sm text-muted-foreground">
            {describeDisconnection(connectedOrganizations)}
          </p>
        )}
        <ActionButton pending={createManifest.isPending}>
          {!createManifest.isPending && (
            <GithubIcon aria-hidden className="size-4" />
          )}
          Create GitHub App
        </ActionButton>
      </form>
    </Form>
  );
}

function describeDisconnection(count: number) {
  const organizations =
    count === 1 ? "the organization" : `the ${count} organizations`;
  return `A new App disconnects ${organizations} connected now, and unlinks their repositories.`;
}

// GitHub reads a manifest from a form posted by the browser, never from a link.
function postManifest({
  action,
  manifest,
}: {
  action: string;
  manifest: string;
}) {
  const form = document.createElement("form");
  form.method = "post";
  form.action = action;
  const field = document.createElement("input");
  field.type = "hidden";
  field.name = "manifest";
  field.value = manifest;
  form.append(field);
  document.body.append(form);
  form.submit();
}
