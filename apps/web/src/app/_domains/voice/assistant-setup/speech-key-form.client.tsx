"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { PasswordInput } from "@workspace/ui/components/password-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { SPEECH_PROVIDERS } from "@workspace/voice-protocol";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { SPEECH_PROVIDER_FACTS } from "../_helpers/ai-providers";
import { SONIOX_REGIONS } from "../_helpers/soniox-regions";
import type { GetAssistantSetupOutput } from "../_services/get-assistant-setup";
import {
  type UpdateSpeechKeyInput,
  UpdateSpeechKeySchema,
} from "../_services/update-speech-key.schema";
import { KeyHelp } from "./key-help";
import { useRefreshAssistantSetup } from "./use-assistant-setup";

type SpeechKeyFormProps = {
  organizationId: string;
  replaces: GetAssistantSetupOutput["speech"]["key"];
  onSaved: () => void;
  /** Null while there is nothing to go back to. */
  onCancel: (() => void) | null;
};

export function SpeechKeyForm({
  organizationId,
  replaces,
  onSaved,
  onCancel,
}: SpeechKeyFormProps) {
  const trpc = useTRPC();
  const refresh = useRefreshAssistantSetup();

  const form = useForm<UpdateSpeechKeyInput>({
    resolver: zodResolver(UpdateSpeechKeySchema),
    defaultValues: {
      organizationId,
      provider: replaces?.provider ?? "soniox",
      apiKey: "",
      region: replaces?.region ?? "us",
    },
  });
  const provider = useWatch({ control: form.control, name: "provider" });
  const { name, keysUrl, placeholder } = SPEECH_PROVIDER_FACTS[provider];

  const updateKey = useMutation(
    trpc.authenticated.integrations.assistant.updateSpeechKey.mutationOptions({
      onSuccess: async () => {
        // The key stays in no field, whatever is shown next.
        form.reset();
        await refresh();
        toast.success("Speech-to-text key saved.");
        onSaved();
      },
    }),
  );

  return (
    <Form {...form}>
      <form
        method="post"
        onSubmit={form.handleSubmit((data) => updateKey.mutate(data))}
        className="flex flex-col gap-4"
      >
        {updateKey.error && (
          <Alert variant="destructive">
            <AlertTitle>The key was not saved</AlertTitle>
            <AlertDescription>{updateKey.error.message}</AlertDescription>
          </Alert>
        )}
        <fieldset disabled={updateKey.isPending} className="contents">
          <FormField
            control={form.control}
            name="provider"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Provider</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {SPEECH_PROVIDERS.map((id) => (
                      <SelectItem key={id} value={id}>
                        {SPEECH_PROVIDER_FACTS[id].name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          {provider === "soniox" && (
            <FormField
              control={form.control}
              name="region"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Region</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {Object.entries(SONIOX_REGIONS).map(([id, region]) => (
                        <SelectItem key={id} value={id}>
                          {region.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    Of the Soniox project. A key works only in its own region.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
          <FormField
            control={form.control}
            name="apiKey"
            render={({ field }) => (
              <FormItem>
                <FormLabel>API key</FormLabel>
                <FormControl>
                  <PasswordInput
                    autoComplete="off"
                    placeholder={placeholder}
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  <KeyHelp url={keysUrl} name={name} />
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </fieldset>
        <div className="flex justify-end gap-2">
          {onCancel && (
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={updateKey.isPending}
            >
              Cancel
            </Button>
          )}
          <ActionButton pending={updateKey.isPending}>
            {replaces ? "Replace key" : "Add key"}
          </ActionButton>
        </div>
      </form>
    </Form>
  );
}
