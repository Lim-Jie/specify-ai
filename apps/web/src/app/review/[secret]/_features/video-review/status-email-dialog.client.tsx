"use client";

import {
  RequestVideoReviewerEmailSchema,
  type RequestVideoReviewerEmailInput,
} from "@/app/api/v1/review/_services/request-video-reviewer-email.schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import { MailIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { readReviewerIdentity } from "../../_helpers/reviewer-identity";
import { sendReviewRequest } from "./send-review-request";

type StatusEmailDialogProps = {
  secret: string;
  videoId: string;
};

// Offered once the browser has a name on the Video: the address belongs to
// that Reviewer, and is confirmed by email before anything else is sent.
export function StatusEmailDialog({ secret, videoId }: StatusEmailDialogProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" aria-label="Email me updates">
          <MailIcon className="size-4" />
          {/* The icon alone on a phone, so the header keeps to one line. */}
          <span className="hidden sm:inline">Email me updates</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        {open ? <StatusEmailForm secret={secret} videoId={videoId} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function StatusEmailForm({ secret, videoId }: StatusEmailDialogProps) {
  const form = useForm<
    z.input<typeof RequestVideoReviewerEmailSchema>,
    unknown,
    RequestVideoReviewerEmailInput
  >({
    resolver: zodResolver(RequestVideoReviewerEmailSchema),
    defaultValues: { email: "" },
  });

  const requestEmail = useMutation({
    mutationFn: async ({ email }: RequestVideoReviewerEmailInput) => {
      const identity = readReviewerIdentity(window.localStorage, videoId);
      return sendReviewRequest<{ emailState: string }>(
        secret,
        "/reviewers/email",
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            ...(identity && { "x-reviewer-token": identity.secret }),
          },
          body: JSON.stringify({ email }),
        },
      );
    },
    onError: (error) => form.setError("root", { message: error.message }),
  });

  if (requestEmail.isSuccess) {
    return (
      <DialogHeader>
        <DialogTitle>Check your inbox</DialogTitle>
        <DialogDescription>
          {requestEmail.data.emailState === "confirmed"
            ? "This address already receives updates on your comments."
            : "Open the link in the email we sent to confirm the address. You will then receive an email when the status of your comments changes."}
        </DialogDescription>
      </DialogHeader>
    );
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((data) => requestEmail.mutate(data))}
        className="space-y-4"
      >
        <DialogHeader>
          <DialogTitle>Email me updates</DialogTitle>
          <DialogDescription>
            Receive an email when the team changes the status of your comments
            on this video.
          </DialogDescription>
        </DialogHeader>
        {form.formState.errors.root ? (
          <p className="text-sm text-destructive">
            {form.formState.errors.root.message}
          </p>
        ) : null}
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  autoFocus
                  autoComplete="email"
                  maxLength={254}
                  placeholder="name@company.com"
                  disabled={requestEmail.isPending}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <DialogFooter>
          <Button type="submit" disabled={requestEmail.isPending}>
            {requestEmail.isPending ? "Sending..." : "Send confirmation"}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
