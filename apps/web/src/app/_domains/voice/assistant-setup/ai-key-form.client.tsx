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
import { Input } from "@workspace/ui/components/input";
import { PasswordInput } from "@workspace/ui/components/password-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { AI_PROVIDERS, type AiProvider } from "@workspace/voice-protocol";
import { useForm, useFormContext, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { AI_PROVIDER_FACTS } from "../_helpers/ai-providers";
import {
  type UpdateAiKeyInput,
  UpdateAiKeySchema,
} from "../_services/update-ai-key.schema";
import { KeyHelp } from "./key-help";
import { useRefreshAssistantSetup } from "./use-assistant-setup";

type AiKeyFormProps = {
  organizationId: string;
  /** Whose key is replaced, or null for a new one of any provider. */
  replaces: { provider: AiProvider; baseUrl: string | null } | null;
  /** Whether an address of one's own can be reached: on one's own computer. */
  isLocal: boolean;
  onSaved: () => void;
  /** Null while there is nothing to go back to. */
  onCancel: (() => void) | null;
};

export function AiKeyForm({
  organizationId,
  replaces,
  isLocal,
  onSaved,
  onCancel,
}: AiKeyFormProps) {
  const trpc = useTRPC();
  const refresh = useRefreshAssistantSetup();

  const form = useForm<UpdateAiKeyInput>({
    resolver: zodResolver(UpdateAiKeySchema),
    defaultValues: {
      organizationId,
      provider: replaces?.provider ?? "anthropic",
      apiKey: "",
      baseUrl: replaces?.baseUrl ?? "",
      model: "",
    },
  });
  const provider = useWatch({ control: form.control, name: "provider" });

  const updateKey = useMutation(
    trpc.authenticated.integrations.assistant.updateKey.mutationOptions({
      onSuccess: async ({ provider, isNew }) => {
        // The key stays in no field, whatever is shown next.
        form.reset();
        await refresh();
        const { name } = AI_PROVIDER_FACTS[provider];
        toast.success(`${name} key ${isNew ? "added" : "replaced"}.`);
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
          {!replaces && <ProviderField isLocal={isLocal} />}
          {provider === "custom" && <AddressFields />}
          <KeyField provider={provider} />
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

type ProviderFieldProps = {
  isLocal: boolean;
};

function ProviderField({ isLocal }: ProviderFieldProps) {
  const { control, clearErrors } = useFormContext<UpdateAiKeyInput>();
  const providers = AI_PROVIDERS.filter((id) => isLocal || id !== "custom");

  return (
    <FormField
      control={control}
      name="provider"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Provider</FormLabel>
          <Select
            value={field.value}
            onValueChange={(value) => {
              // What was wrong with the key of the other provider.
              clearErrors();
              field.onChange(value);
            }}
          >
            <FormControl>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {providers.map((id) => (
                <SelectItem key={id} value={id}>
                  {AI_PROVIDER_FACTS[id].name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function AddressFields() {
  const { control } = useFormContext<UpdateAiKeyInput>();

  return (
    <>
      <FormField
        control={control}
        name="baseUrl"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Address</FormLabel>
            <FormControl>
              <Input
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                placeholder="http://localhost:11434/v1"
                {...field}
              />
            </FormControl>
            <FormDescription>
              Of Ollama, LM Studio, vLLM or any other API that is compatible
              with OpenAI&apos;s. The model has to be able to use tools.
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="model"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Model (optional)</FormLabel>
            <FormControl>
              <Input autoComplete="off" spellCheck={false} {...field} />
            </FormControl>
            <FormDescription>
              Leave it empty for the first one the address lists.
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );
}

type KeyFieldProps = {
  provider: AiProvider;
};

function KeyField({ provider }: KeyFieldProps) {
  const { control } = useFormContext<UpdateAiKeyInput>();
  const { company, keysUrl, placeholder } = AI_PROVIDER_FACTS[provider];

  return (
    <FormField
      control={control}
      name="apiKey"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{keysUrl ? "API key" : "API key (optional)"}</FormLabel>
          <FormControl>
            <PasswordInput
              autoComplete="off"
              placeholder={placeholder}
              {...field}
            />
          </FormControl>
          {keysUrl && (
            <FormDescription>
              <KeyHelp url={keysUrl} name={company} />
            </FormDescription>
          )}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
