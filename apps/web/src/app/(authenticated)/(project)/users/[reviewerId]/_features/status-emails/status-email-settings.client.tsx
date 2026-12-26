"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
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
import { Switch } from "@workspace/ui/components/switch";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  UpdateReviewerNotificationsSchema,
  type UpdateReviewerNotificationsInput,
  type UpdateReviewerNotificationsValues,
} from "../../../_services/update-reviewer-notifications.schema";
import type { GetReviewerOutput } from "../../_services/get-reviewer";

type StatusEmailSettingsProps = {
  reviewer: GetReviewerOutput;
};

const STATE_LABELS: Record<GetReviewerOutput["emailState"], string> = {
  none: "No address",
  pending: "Waiting for confirmation",
  confirmed: "Confirmed",
  unsubscribed: "Unsubscribed",
};

export function StatusEmailSettings({ reviewer }: StatusEmailSettingsProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const form = useForm<
    UpdateReviewerNotificationsValues,
    unknown,
    UpdateReviewerNotificationsInput
  >({
    resolver: zodResolver(UpdateReviewerNotificationsSchema),
    values: {
      reviewerId: reviewer.id,
      email: reviewer.email ?? "",
      isDeveloper: reviewer.isDeveloper,
      resendConfirmation: false,
    },
  });

  const update = useMutation(
    trpc.authenticated.projects.reviewer.updateNotifications.mutationOptions({
      onSuccess: async ({ confirmationSent }) => {
        await queryClient.invalidateQueries({
          queryKey: trpc.authenticated.projects.reviewer.pathKey(),
        });
        toast.success(
          confirmationSent ? "Saved. A confirmation email was sent." : "Saved.",
        );
      },
      onError: (error) => {
        toast.error(error.message);
      },
    }),
  );

  const canResend =
    reviewer.emailState === "pending" || reviewer.emailState === "unsubscribed";

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((values) => update.mutate(values))}
        className="flex flex-col gap-4 border-t pt-4"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-medium">Status emails</h2>
          <Badge
            variant={
              reviewer.emailState === "confirmed" ? "outline" : "secondary"
            }
          >
            {reviewer.isDeveloper
              ? "Off for developers"
              : STATE_LABELS[reviewer.emailState]}
          </Badge>
        </div>
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  autoComplete="off"
                  placeholder="name@company.com"
                  maxLength={254}
                  disabled={update.isPending}
                  {...field}
                />
              </FormControl>
              <FormDescription>
                Emailed when the status of their feedback changes, once they
                confirm the address.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="isDeveloper"
          render={({ field }) => (
            <FormItem className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <FormLabel>Developer</FormLabel>
                <FormDescription>
                  A developer of your team. No status email is sent.
                </FormDescription>
              </div>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={update.isPending}
                />
              </FormControl>
            </FormItem>
          )}
        />
        <div className="-mx-2 flex flex-wrap items-center gap-1">
          <Button type="submit" size="sm" disabled={update.isPending}>
            {update.isPending ? "Saving..." : "Save"}
          </Button>
          {canResend && reviewer.email ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={update.isPending}
              onClick={() =>
                update.mutate({
                  reviewerId: reviewer.id,
                  email: reviewer.email ?? "",
                  isDeveloper: reviewer.isDeveloper,
                  resendConfirmation: true,
                })
              }
            >
              Resend confirmation
            </Button>
          ) : null}
        </div>
      </form>
    </Form>
  );
}
