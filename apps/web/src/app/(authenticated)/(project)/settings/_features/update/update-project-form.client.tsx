"use client";

import {
  SettingsCard,
  SettingsField,
  SettingsFooter,
  SettingsFormError,
  SettingsRow,
  SettingsSkeleton,
} from "@/app/(authenticated)/_components/settings-section";
import type { GetProjectOutput } from "@/app/(authenticated)/(project)/settings/_services/get-project";
import type { UpdateProjectInput } from "@/app/(authenticated)/(project)/settings/_services/update-project.schema";
import { UpdateProjectSchema } from "@/app/(authenticated)/(project)/settings/_services/update-project.schema";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Button } from "@workspace/ui/components/button";
import { CopyableText } from "@workspace/ui/components/copyable-text";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from "@workspace/ui/components/field";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import { Switch } from "@workspace/ui/components/switch";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

type UpdateProjectFormProps = {
  projectId: string;
};

export function UpdateProjectForm({ projectId }: UpdateProjectFormProps) {
  const trpc = useTRPC();

  const projectQuery = useQuery(
    trpc.authenticated.projects.get.queryOptions({ projectId }),
  );

  return matchQueryStatus(projectQuery, {
    Loading: <SettingsSkeleton rows={5} hasFooter />,
    Errored: (error) => (
      <Alert variant="destructive">
        <AlertTitle>Failed to load the project</AlertTitle>
        <AlertDescription>{getErrorMessage(error)}</AlertDescription>
      </Alert>
    ),
    // The service throws when the Project is missing, so this branch only
    // narrows the loaded data for the fields below.
    Empty: (
      <p className="text-sm text-muted-foreground">
        This project is unavailable.
      </p>
    ),
    Success: ({ data: project }) => (
      <UpdateProjectFields projectId={projectId} project={project} />
    ),
  });
}

type UpdateProjectFieldsProps = {
  projectId: string;
  project: GetProjectOutput;
};

function UpdateProjectFields({ projectId, project }: UpdateProjectFieldsProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const updateProject = useMutation(
    trpc.authenticated.projects.update.mutationOptions({
      onSuccess: async () => {
        await Promise.all([
          queryClient.invalidateQueries(
            trpc.authenticated.projects.get.queryOptions({ projectId }),
          ),
          queryClient.invalidateQueries({
            queryKey: trpc.authenticated.projects.list.queryKey(),
          }),
        ]);
        toast.success("Project updated.");
      },
      onError: (error) => {
        form.setError("root", { message: error.message });
      },
    }),
  );

  const form = useForm<UpdateProjectInput>({
    resolver: zodResolver(UpdateProjectSchema),
    values: {
      projectId,
      name: project.name,
      siteUrl: project.siteUrl,
      widgetEnabled: project.widgetConfig?.enabled ?? true,
      voiceEnabled: project.widgetConfig?.voiceEnabled ?? false,
    },
  });

  const onSubmit = (data: UpdateProjectInput) => {
    updateProject.mutate(data);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <SettingsCard>
          <SettingsFormError message={form.formState.errors.root?.message} />

          <SettingsRow label="Project ID">
            <CopyableText className="w-fit font-mono text-sm">
              {project.publicId}
            </CopyableText>
          </SettingsRow>

          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <SettingsField label="Project name">
                <FormControl>
                  <Input disabled={updateProject.isPending} {...field} />
                </FormControl>
              </SettingsField>
            )}
          />

          <FormField
            control={form.control}
            name="siteUrl"
            render={({ field }) => (
              <SettingsField
                label="Site address"
                description="The widget works on this domain and its subdomains, over http or https. localhost always works."
              >
                <FormControl>
                  <Input
                    placeholder="https://client.com"
                    disabled={updateProject.isPending}
                    {...field}
                  />
                </FormControl>
              </SettingsField>
            )}
          />

          <FormField
            control={form.control}
            name="widgetEnabled"
            render={({ field }) => (
              <SwitchRow
                id="widget-enabled-switch"
                title="Widget enabled"
                description="Show the feedback widget on your site. Disable to hide it without removing the snippet."
              >
                <Switch
                  id="widget-enabled-switch"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={updateProject.isPending}
                />
              </SwitchRow>
            )}
          />

          <FormField
            control={form.control}
            name="voiceEnabled"
            render={({ field }) => (
              <SwitchRow
                id="voice-enabled-switch"
                title="Voice assistant enabled"
                description="Let reviewers talk to an assistant that writes their comments. It needs the widget, and an AI provider and a speech-to-text key on the Integrations page."
              >
                <Switch
                  id="voice-enabled-switch"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={updateProject.isPending}
                />
              </SwitchRow>
            )}
          />

          <SettingsFooter>
            <Button
              type="submit"
              variant={form.formState.isDirty ? "default" : "outline"}
              disabled={updateProject.isPending}
            >
              {updateProject.isPending ? "Updating..." : "Update"}
            </Button>
          </SettingsFooter>
        </SettingsCard>
      </form>
    </Form>
  );
}

type SwitchRowProps = {
  id: string;
  title: string;
  description: string;
  /** The switch. */
  children: React.ReactNode;
};

/** A switch at the end of its row, where the whole row turns it. */
function SwitchRow({ id, title, description, children }: SwitchRowProps) {
  return (
    <FormItem>
      <FieldLabel
        htmlFor={id}
        className="cursor-pointer has-[>[data-slot=field]]:rounded-none has-[>[data-slot=field]]:border-0 [&>*]:data-[slot=field]:p-5 [&>*]:data-[slot=field]:md:px-6"
      >
        <Field orientation="horizontal" className="gap-8">
          <FieldContent>
            <FieldTitle>{title}</FieldTitle>
            <FieldDescription className="max-w-2xl">
              {description}
            </FieldDescription>
          </FieldContent>
          <FormControl>{children}</FormControl>
        </Field>
      </FieldLabel>
      <FormMessage />
    </FormItem>
  );
}
