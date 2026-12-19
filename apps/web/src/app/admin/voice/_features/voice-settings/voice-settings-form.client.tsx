"use client";

import {
  CLAUDE_MODELS,
  EFFORT_LABELS,
  EFFORT_LEVELS,
} from "@/app/_domains/voice";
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
    // Saving a token refetches the settings, which must not undo typed edits.
    resetOptions: { keepDirtyValues: true },
  });

  // A model set outside this form stays selectable.
  const models = CLAUDE_MODELS.some(({ id }) => id === settings.model)
    ? CLAUDE_MODELS
    : [...CLAUDE_MODELS, { id: settings.model, label: settings.model }];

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
              <FormLabel>Model</FormLabel>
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
                  {models.map(({ id, label }) => (
                    <SelectItem key={id} value={id}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
