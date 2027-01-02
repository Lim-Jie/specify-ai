"use client";

import {
  SettingsField,
  SettingsFooter,
  SettingsFormError,
} from "@/app/(authenticated)/_components/settings-section";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@workspace/ui/components/button";
import { Form, FormControl, FormField } from "@workspace/ui/components/form";
import { PasswordInput } from "@workspace/ui/components/password-input";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { UpdatePasswordInput } from "@/app/(authenticated)/account/settings/_services/update-password.schema";
import { UpdatePasswordSchema } from "@/app/(authenticated)/account/settings/_services/update-password.schema";

export function PasswordForm() {
  const trpc = useTRPC();

  const form = useForm<UpdatePasswordInput>({
    resolver: zodResolver(UpdatePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const changePasswordMutation = useMutation(
    trpc.authenticated.account.password.update.mutationOptions({
      onSuccess: () => {
        toast.success("Password changed successfully.");
        form.reset();
      },
      onError: (error) => {
        const message = error.message || "An error occurred.";
        form.setError("root", { message });
      },
    }),
  );

  const onSubmit = async (data: UpdatePasswordInput) => {
    changePasswordMutation.mutate(data);
  };

  return (
    <Form {...form}>
      <form
        method="post"
        onSubmit={form.handleSubmit(onSubmit)}
        className="divide-y"
      >
        <SettingsFormError message={form.formState.errors.root?.message} />

        <FormField
          control={form.control}
          name="currentPassword"
          render={({ field }) => (
            <SettingsField label="Current password">
              <FormControl>
                <PasswordInput
                  placeholder="Enter your current password"
                  autoComplete="current-password"
                  {...field}
                />
              </FormControl>
            </SettingsField>
          )}
        />

        <FormField
          control={form.control}
          name="newPassword"
          render={({ field }) => (
            <SettingsField
              label="New password"
              description="At least 8 characters, with a letter, a number, and a special character."
            >
              <FormControl>
                <PasswordInput
                  placeholder="Enter your new password"
                  autoComplete="new-password"
                  {...field}
                />
              </FormControl>
            </SettingsField>
          )}
        />

        <FormField
          control={form.control}
          name="confirmPassword"
          render={({ field }) => (
            <SettingsField label="Confirm password">
              <FormControl>
                <PasswordInput
                  placeholder="Confirm your new password"
                  autoComplete="new-password"
                  {...field}
                />
              </FormControl>
            </SettingsField>
          )}
        />

        <SettingsFooter>
          <Button
            type="submit"
            variant={form.formState.isDirty ? "default" : "outline"}
            disabled={changePasswordMutation.isPending}
          >
            {changePasswordMutation.isPending
              ? "Changing..."
              : "Change password"}
          </Button>
        </SettingsFooter>
      </form>
    </Form>
  );
}
