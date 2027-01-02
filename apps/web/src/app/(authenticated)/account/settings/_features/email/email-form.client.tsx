"use client";

import {
  SettingsField,
  SettingsFooter,
  SettingsFormError,
  SettingsMessage,
  SettingsRowsSkeleton,
} from "@/app/(authenticated)/_components/settings-section";
import { changeEmail } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Button } from "@workspace/ui/components/button";
import { Form, FormControl, FormField } from "@workspace/ui/components/form";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@workspace/ui/components/input-group";
import { CheckIcon } from "lucide-react";
import * as React from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { ChangeEmailInput } from "@/app/(authenticated)/account/settings/_services/change-email.schema";
import { ChangeEmailSchema } from "@/app/(authenticated)/account/settings/_services/change-email.schema";

export function EmailForm() {
  const trpc = useTRPC();

  const currentEmailQuery = useQuery(
    trpc.authenticated.account.email.get.queryOptions(),
  );

  return matchQueryStatus(currentEmailQuery, {
    Loading: <SettingsRowsSkeleton rows={1} hasFooter />,
    Errored: (error) => (
      <SettingsMessage>
        <Alert variant="destructive">
          <AlertTitle>Failed to load your email address</AlertTitle>
          <AlertDescription>{getErrorMessage(error)}</AlertDescription>
        </Alert>
      </SettingsMessage>
    ),
    // The service throws when the User is missing, so this branch only narrows
    // the loaded data for the fields below.
    Empty: (
      <SettingsMessage>Your email address is unavailable.</SettingsMessage>
    ),
    Success: ({ data }) => (
      <EmailFields
        currentEmail={data.currentEmail}
        emailVerified={data.emailVerified}
      />
    ),
  });
}

type EmailFieldsProps = {
  currentEmail: string;
  emailVerified: boolean;
};

function EmailFields({ currentEmail, emailVerified }: EmailFieldsProps) {
  const [isPending, setIsPending] = React.useState(false);
  const [showSuccessMessage, setShowSuccessMessage] = React.useState(false);

  const form = useForm<ChangeEmailInput>({
    resolver: zodResolver(ChangeEmailSchema),
    values: {
      newEmail: currentEmail,
    },
  });

  const onSubmit = async (data: ChangeEmailInput) => {
    try {
      setIsPending(true);
      setShowSuccessMessage(false);

      // changeEmail reports a refusal in its result instead of rejecting.
      const { error } = await changeEmail({
        newEmail: data.newEmail,
        callbackURL: "/account/settings",
      });
      if (error) throw new Error(error.message);

      toast.success("Verification email sent.");
      setShowSuccessMessage(true);
      form.reset();
    } catch (error) {
      let errorMessage = "Unable to change email. Please try again.";

      if (error instanceof Error && error.message !== "") {
        errorMessage = error.message;
      }

      form.setError("root", { message: errorMessage });
      toast.error(errorMessage);
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="divide-y">
        <SettingsFormError message={form.formState.errors.root?.message} />

        {showSuccessMessage && (
          <SettingsMessage>
            <Alert variant="info">
              <AlertTitle>Verification required</AlertTitle>
              <AlertDescription>
                A verification email has been sent to your new address. Please
                check your inbox and click the link to confirm the change.
              </AlertDescription>
            </Alert>
          </SettingsMessage>
        )}

        <FormField
          control={form.control}
          name="newEmail"
          render={({ field }) => (
            <SettingsField label="Email address" description="Used to sign in.">
              <InputGroup>
                <FormControl>
                  <InputGroupInput
                    type="email"
                    placeholder="you@example.com"
                    {...field}
                  />
                </FormControl>
                {/* Said of the saved address, not of one being typed. */}
                {emailVerified && !form.formState.isDirty && (
                  <InputGroupAddon align="inline-end">
                    <CheckIcon aria-hidden className="text-success" />
                    Verified
                  </InputGroupAddon>
                )}
              </InputGroup>
            </SettingsField>
          )}
        />

        <SettingsFooter>
          <Button
            type="submit"
            variant={form.formState.isDirty ? "default" : "outline"}
            disabled={isPending}
          >
            {isPending ? "Sending..." : "Change email"}
          </Button>
        </SettingsFooter>
      </form>
    </Form>
  );
}
