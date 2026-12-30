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
import { Button } from "@workspace/ui/components/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { PasswordInput } from "@workspace/ui/components/password-input";
import { ExternalLink } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import {
  type CreateTrelloKeyConnectionInput,
  CreateTrelloKeyConnectionSchema,
} from "../../_services/create-trello-key-connection.schema";
import { TrelloKeyStep } from "./trello-key-step";

const TRELLO_APPS_URL = "https://trello.com/apps/admin";

export function TrelloKeyForm() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const form = useForm<CreateTrelloKeyConnectionInput>({
    resolver: zodResolver(CreateTrelloKeyConnectionSchema),
    defaultValues: { apiKey: "", token: "" },
  });
  const apiKey = CreateTrelloKeyConnectionSchema.shape.apiKey.safeParse(
    useWatch({ control: form.control, name: "apiKey" }),
  ).data;

  const connect = useMutation(
    trpc.authenticated.integrations.trello.createKeyConnection.mutationOptions({
      onSuccess: async ({ memberDisplayName }) => {
        form.reset();
        await queryClient.invalidateQueries({
          queryKey:
            trpc.authenticated.integrations.trello.getInstallation.queryKey(),
        });
        toast.success(`Trello connected as ${memberDisplayName}.`);
      },
    }),
  );

  return (
    <Form {...form}>
      <form
        method="post"
        onSubmit={form.handleSubmit((data) => connect.mutate(data))}
        className="flex flex-col gap-6"
      >
        <ol className="flex flex-col gap-6">
          <TrelloKeyStep number={1} title="Create an app in Trello">
            <p className="text-muted-foreground">
              Open{" "}
              <a
                href={TRELLO_APPS_URL}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-4 hover:text-foreground"
              >
                trello.com/apps/admin
              </a>
              , select New, and choose &ldquo;My app doesn&apos;t use Power-Up
              capabilities&rdquo;. Fill in the form, then select Create. The
              first time, Trello asks you to accept an agreement.
            </p>
          </TrelloKeyStep>

          <TrelloKeyStep number={2} title="Copy the API key">
            <p className="text-muted-foreground">
              In the Trello Auth tab of the app, select &ldquo;Generate a new
              API Key&rdquo;. Copy the API key, not the secret below it.
            </p>
            <FormField
              control={form.control}
              name="apiKey"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>API key</FormLabel>
                  <FormControl>
                    <PasswordInput
                      autoComplete="off"
                      disabled={connect.isPending}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </TrelloKeyStep>

          <TrelloKeyStep number={3} title="Allow access">
            <p className="text-muted-foreground">
              {apiKey
                ? "Trello asks whether Specify may read and write. Select Allow, then copy the token it shows."
                : "Paste the API key first. The page that makes the token needs it."}
            </p>
            {apiKey ? (
              <Button variant="outline" size="sm" className="w-fit" asChild>
                <a
                  href={buildAuthorizeUrl(apiKey)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open Trello
                  <ExternalLink aria-hidden className="size-3" />
                </a>
              </Button>
            ) : (
              <Button variant="outline" size="sm" className="w-fit" disabled>
                Open Trello
                <ExternalLink aria-hidden className="size-3" />
              </Button>
            )}
            <FormField
              control={form.control}
              name="token"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Token</FormLabel>
                  <FormControl>
                    <PasswordInput
                      autoComplete="off"
                      disabled={connect.isPending}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </TrelloKeyStep>
        </ol>

        {connect.error && (
          <Alert variant="destructive">
            <AlertTitle>Trello is not connected</AlertTitle>
            <AlertDescription>{connect.error.message}</AlertDescription>
          </Alert>
        )}

        <ActionButton pending={connect.isPending}>Connect Trello</ActionButton>
      </form>
    </Form>
  );
}

// Trello shows the token on its own page: with no address to return to, it
// never travels in one.
function buildAuthorizeUrl(apiKey: string) {
  return `https://trello.com/1/authorize?expiration=never&scope=read,write&response_type=token&name=Specify&key=${encodeURIComponent(apiKey)}`;
}
