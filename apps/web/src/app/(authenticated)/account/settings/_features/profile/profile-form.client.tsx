"use client";

import {
  SettingsField,
  SettingsFooter,
  SettingsFormError,
  SettingsMessage,
  SettingsRowsSkeleton,
} from "@/app/(authenticated)/_components/settings-section";
import { useSession } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Button } from "@workspace/ui/components/button";
import { Form, FormControl, FormField } from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { UpdateProfileInput } from "@/app/(authenticated)/account/settings/_services/update-profile.schema";
import { UpdateProfileSchema } from "@/app/(authenticated)/account/settings/_services/update-profile.schema";

export function ProfileForm() {
  const trpc = useTRPC();

  const profileQuery = useQuery(
    trpc.authenticated.account.profile.get.queryOptions(),
  );

  return matchQueryStatus(profileQuery, {
    Loading: <SettingsRowsSkeleton rows={2} hasFooter />,
    Errored: (error) => (
      <SettingsMessage>
        <Alert variant="destructive">
          <AlertTitle>Failed to load your profile</AlertTitle>
          <AlertDescription>{getErrorMessage(error)}</AlertDescription>
        </Alert>
      </SettingsMessage>
    ),
    // The service always returns both keys, so this branch only narrows the
    // loaded data for the fields below.
    Empty: <SettingsMessage>Your profile is unavailable.</SettingsMessage>,
    Success: ({ data }) => (
      <ProfileFields
        firstName={data.firstName ?? ""}
        lastName={data.lastName ?? ""}
      />
    ),
  });
}

type ProfileFieldsProps = {
  firstName: string;
  lastName: string;
};

function ProfileFields({ firstName, lastName }: ProfileFieldsProps) {
  const trpc = useTRPC();
  const { refetch: refetchSession } = useSession();

  const form = useForm<UpdateProfileInput>({
    resolver: zodResolver(UpdateProfileSchema),
    values: {
      firstName,
      lastName,
    },
  });

  const updateProfileMutation = useMutation(
    trpc.authenticated.account.profile.update.mutationOptions({
      onSuccess: async (_result, saved) => {
        form.reset(saved);
        await refetchSession({ query: { disableCookieCache: true } });
        toast.success("Profile updated successfully.");
      },
      onError: (error) => {
        const message = error.message || "An error occurred.";
        form.setError("root", { message });
      },
    }),
  );

  const onSubmit = async (data: UpdateProfileInput) => {
    updateProfileMutation.mutate(data);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="divide-y">
        <SettingsFormError message={form.formState.errors.root?.message} />

        <FormField
          control={form.control}
          name="firstName"
          render={({ field }) => (
            <SettingsField label="First name">
              <FormControl>
                <Input placeholder="Enter your first name" {...field} />
              </FormControl>
            </SettingsField>
          )}
        />

        <FormField
          control={form.control}
          name="lastName"
          render={({ field }) => (
            <SettingsField label="Last name">
              <FormControl>
                <Input placeholder="Enter your last name" {...field} />
              </FormControl>
            </SettingsField>
          )}
        />

        <SettingsFooter>
          <Button
            type="submit"
            variant={form.formState.isDirty ? "default" : "outline"}
            disabled={updateProfileMutation.isPending}
          >
            {updateProfileMutation.isPending ? "Updating..." : "Update profile"}
          </Button>
        </SettingsFooter>
      </form>
    </Form>
  );
}
