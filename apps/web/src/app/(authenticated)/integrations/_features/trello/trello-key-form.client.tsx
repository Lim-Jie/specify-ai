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
import { ServiceStep } from "../../_components/service-set-up";
import {
  type CreateTrelloKeyConnectionInput,
  CreateTrelloKeyConnectionSchema,
} from "../../_services/create-trello-key-connection.schema";

const TRELLO_APPS_URL = "https://trello.com/apps/admin";

type TrelloKeyFormProps = {
  /** Outline where signing in to Trello is offered first. */
  submitVariant: "default" | "outline";
};

export function TrelloKeyForm({ submitVariant }: TrelloKeyFormProps) {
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
      >
        <ol className="flex flex-col gap-8">
          <ServiceStep
            number={1}
            title="Create an app in Trello"
            explanation={
              <p>
                Open{" "}
                <a
                  href={TRELLO_APPS_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="text-foreground underline underline-offset-4"
                >
                  trello.com/apps/admin
                </a>
                , select New, and choose &ldquo;My app doesn&apos;t use Power-Up
                capabilities&rdquo;. Fill in the form, then select Create. The
                first time, Trello asks you to accept an agreement.
              </p>
            }
          />

          <ServiceStep
            number={2}
            title="Copy the API key"
            explanation={
              <p>
                In the Trello Auth tab of the app, select &ldquo;Generate a new
                API Key&rdquo;. Copy the API key, not the secret below it.
              </p>
            }
          >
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
          </ServiceStep>

          <ServiceStep
            number={3}
            title="Allow access"
            explanation={
              <p>
                {apiKey
                  ? "Trello asks whether Specify may read and write. Select Allow, then copy the token it shows."
                  : "Paste the API key first. The page that makes the token needs it."}
              </p>
            }
          >
            {apiKey ? (
              <Button variant="outline" className="self-start" asChild>
                <a
                  href={buildAuthorizeUrl(apiKey)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open Trello
                  <ExternalLink aria-hidden />
                </a>
              </Button>
            ) : (
              <Button variant="outline" className="self-start" disabled>
                Open Trello
                <ExternalLink aria-hidden />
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
            {connect.error && (
              <Alert variant="destructive">
                <AlertTitle>Trello is not connected</AlertTitle>
                <AlertDescription>{connect.error.message}</AlertDescription>
              </Alert>
            )}

            <ActionButton
              variant={submitVariant}
              pending={connect.isPending}
              className="self-start"
            >
              Connect Trello
            </ActionButton>
          </ServiceStep>
        </ol>
      </form>
    </Form>
  );
}

// Trello shows the token on its own page: with no address to return to, it
// never travels in one.
function buildAuthorizeUrl(apiKey: string) {
  return `https://trello.com/1/authorize?expiration=never&scope=read,write&response_type=token&name=Specify&key=${encodeURIComponent(apiKey)}`;
}
