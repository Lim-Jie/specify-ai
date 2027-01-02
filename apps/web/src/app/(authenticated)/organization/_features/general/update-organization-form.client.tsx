"use client";

import {
  SettingsField,
  SettingsFooter,
  SettingsFormError,
} from "@/app/(authenticated)/_components/settings-section";
import { useActiveOrganization } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@workspace/ui/components/button";
import { Form, FormControl, FormField } from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import { useForm, useWatch } from "react-hook-form";
import slugify from "slugify";
import { toast } from "sonner";
import type { UpdateOrganizationInput } from "../../_services/update-organization.schema";
import { UpdateOrganizationSchema } from "../../_services/update-organization.schema";

export function UpdateOrganizationForm() {
  const trpc = useTRPC();
  const { data: activeOrg, refetch: refetchActiveOrg } =
    useActiveOrganization();

  const updateOrganization = useMutation(
    trpc.authenticated.organization.update.mutationOptions({
      onSuccess: async () => {
        await refetchActiveOrg();
        toast.success("Organization updated successfully.");
      },
      onError: (error) => {
        form.setError("root", {
          message: error.message || "Error updating organization.",
        });
      },
    }),
  );

  const form = useForm<UpdateOrganizationInput>({
    resolver: zodResolver(UpdateOrganizationSchema),
    defaultValues: {
      organizationId: "",
      name: "",
    },
    values: activeOrg
      ? { organizationId: activeOrg.id, name: activeOrg.name }
      : undefined,
  });

  const nameValue = useWatch({ control: form.control, name: "name" });
  const slugPreview = slugify(nameValue, { lower: true, strict: true });

  const onSubmit = (data: UpdateOrganizationInput) => {
    updateOrganization.mutate(data);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="divide-y">
        <SettingsFormError message={form.formState.errors.root?.message} />

        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <SettingsField
              label="Name"
              description={slugPreview && <>Slug: {slugPreview}</>}
            >
              <FormControl>
                <Input
                  placeholder="Organization name"
                  disabled={updateOrganization.isPending}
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
            disabled={updateOrganization.isPending}
          >
            {updateOrganization.isPending ? "Updating..." : "Update"}
          </Button>
        </SettingsFooter>
      </form>
    </Form>
  );
}
