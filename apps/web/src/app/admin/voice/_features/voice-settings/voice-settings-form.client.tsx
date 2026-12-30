"use client";

import { EFFORT_LABELS, EFFORT_LEVELS } from "@/app/_domains/voice";
import { getModelLabel } from "@/app/_domains/voice/_helpers/claude-models";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { Input } from "@workspace/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { GetVoiceSettingsOutput } from "../../_services/get-voice-settings";
import {
  type UpdateVoiceSettingsInput,
  UpdateVoiceSettingsSchema,
} from "../../_services/update-voice-settings.schema";

export function VoiceSettingsForm() {
  const trpc = useTRPC();
  const settingsQuery = useQuery(trpc.admin.voice.getSettings.queryOptions());

  return matchQueryStatus(settingsQuery, {
    Loading: (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    ),
    Errored: (error) => (
      <Alert variant="destructive">
        <AlertTitle>Failed to load the settings</AlertTitle>
        <AlertDescription>{getErrorMessage(error)}</AlertDescription>
      </Alert>
    ),
    Empty: (
      <p className="text-sm text-muted-foreground">
        These settings are unavailable.
      </p>
    ),
    Success: ({ data: settings }) => (
      <VoiceSettingsFields settings={settings} />
    ),
  });
}

/** Why there is no other model to pick. */
const MODELS_NOTE = {
  ready: (
    <FormDescription>
      For organizations that run on Claude. The model of every other provider is
      picked on the Integrations page.
    </FormDescription>
  ),
  unavailable: (
    <FormDescription>
      Claude did not list its models. Try again in a minute.
    </FormDescription>
  ),
  not_connected: (
    <FormDescription>
      Connect Claude on the Integrations page to pick another model.
    </FormDescription>
  ),
};

type VoiceSettingsFieldsProps = {
  settings: GetVoiceSettingsOutput;
};

function VoiceSettingsFields({ settings }: VoiceSettingsFieldsProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const updateSettings = useMutation(
    trpc.admin.voice.updateSettings.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey: trpc.admin.voice.getSettings.queryKey(),
        });
        toast.success("Settings saved.");
      },
      onError: (error) => {
        toast.error(error.message);
      },
    }),
  );

  const form = useForm<UpdateVoiceSettingsInput>({
    resolver: zodResolver(UpdateVoiceSettingsSchema),
    values: {
      model: settings.model,
      effort: settings.effort,
      dailyTurnLimit: settings.dailyTurnLimit,
    },
    // A refetch of the settings, as after a save, must not undo typed edits.
    resetOptions: { keepDirtyValues: true },
  });

  const modelsQuery = useQuery(trpc.admin.voice.listModels.queryOptions());
  const offered = modelsQuery.data?.models.map(({ id }) => id) ?? [];
  // The one in use stays selectable, whatever Claude offers.
  const models = offered.includes(settings.model)
    ? offered
    : [settings.model, ...offered];

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((data) => updateSettings.mutate(data))}
        className="flex flex-col gap-6"
      >
        <FormField
          control={form.control}
          name="model"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Claude model</FormLabel>
              <Select
                value={field.value}
                onValueChange={field.onChange}
                disabled={updateSettings.isPending}
              >
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {models.map((model) => (
                    <SelectItem key={model} value={model}>
                      {getModelLabel(model)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {matchQueryStatus(modelsQuery, {
                Loading: <></>,
                Errored: MODELS_NOTE.unavailable,
                Empty: MODELS_NOTE.not_connected,
                Success: ({ data }) => MODELS_NOTE[data.status],
              })}
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="effort"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Effort</FormLabel>
              <Select
                value={field.value}
                onValueChange={field.onChange}
                disabled={updateSettings.isPending}
              >
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {EFFORT_LEVELS.map((effort) => (
                    <SelectItem key={effort} value={effort}>
                      {EFFORT_LABELS[effort]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormDescription>
                Lower answers sooner and uses less of the plan.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="dailyTurnLimit"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Daily turn limit</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  placeholder="No limit"
                  disabled={updateSettings.isPending}
                  {...field}
                  value={field.value ?? ""}
                  onChange={(event) =>
                    field.onChange(
                      event.target.value === ""
                        ? null
                        : event.target.valueAsNumber,
                    )
                  }
                />
              </FormControl>
              <FormDescription>
                Turns all projects can use together in one day, in UTC. Leave it
                empty for no limit.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <ActionButton pending={updateSettings.isPending} className="self-end">
          Save
        </ActionButton>
      </form>
    </Form>
  );
}
