"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@workspace/ui/components/button";
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@workspace/ui/components/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover";
import { Skeleton } from "@workspace/ui/components/skeleton";
import type { OfferedModel } from "@workspace/voice-protocol";
import { Check, ChevronsUpDown } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  type AiConnectionRef,
  describeConnectionRef,
} from "../_helpers/ai-connection-ref";
import { useRefreshAssistantSetup } from "./use-assistant-setup";

type ModelPickerProps = {
  organizationId: string;
  connection: AiConnectionRef;
  model: string | null;
};

/** The model of a connection. Its list is only asked for once it is opened. */
export function ModelPicker({
  organizationId,
  connection,
  model,
}: ModelPickerProps) {
  const trpc = useTRPC();
  const refresh = useRefreshAssistantSetup();
  const [isOpen, setIsOpen] = useState(false);
  const [typed, setTyped] = useState("");

  const updateModel = useMutation(
    trpc.authenticated.integrations.assistant.updateModel.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success("Model saved.");
      },
      onError: (error) => {
        toast.error(error.message);
      },
    }),
  );
  const pick = (id: string) => {
    setIsOpen(false);
    if (id === model) return;
    updateModel.mutate({
      connection: { organizationId, ...connection },
      model: id,
    });
  };

  return (
    // Modal, so that its list scrolls and takes the focus over a dialog too.
    <Popover open={isOpen} onOpenChange={setIsOpen} modal>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          role="combobox"
          aria-expanded={isOpen}
          aria-label={`Model of ${describeConnectionRef(connection)}`}
          disabled={updateModel.isPending}
          className="w-full max-w-xs justify-between font-normal"
        >
          <span className="truncate">{model ?? "Choose a model"}</span>
          <ChevronsUpDown className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-64 p-0"
      >
        <Command>
          <CommandInput
            placeholder="Search models"
            value={typed}
            onValueChange={setTyped}
          />
          <CommandList>
            <ModelOptions
              organizationId={organizationId}
              connection={connection}
              model={model}
              typed={typed.trim()}
              onPick={pick}
            />
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

type ModelOptionsProps = ModelPickerProps & {
  typed: string;
  onPick: (id: string) => void;
};

function ModelOptions({
  organizationId,
  connection,
  model,
  typed,
  onPick,
}: ModelOptionsProps) {
  const trpc = useTRPC();
  const modelsQuery = useQuery(
    trpc.authenticated.integrations.assistant.getModels.queryOptions({
      organizationId,
      ...connection,
    }),
  );
  // An address of one's own may list none, or not all, so any name will do.
  const takesAnyName =
    connection.kind === "api_key" && connection.provider === "custom";

  return matchQueryStatus(modelsQuery, {
    Loading: (
      <div className="flex flex-col gap-2 p-2">
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-5 w-5/6" />
      </div>
    ),
    Errored: (error) => <ModelNote>{getErrorMessage(error)}</ModelNote>,
    Empty: <ModelNote>The models are unavailable.</ModelNote>,
    Success: ({ data }) => {
      const models = data.models ?? [];
      const isListed = models.some(({ id }) => id === typed);
      return (
        <>
          {models.length === 0 && (
            <ModelNote>
              {takesAnyName
                ? "This address lists no models. Type the name of one."
                : "The provider did not list its models. Try again in a minute."}
            </ModelNote>
          )}
          <CommandGroup>
            {models.map(({ id, name }) => (
              <ModelOption
                key={id}
                id={id}
                name={name}
                isPicked={id === model}
                onPick={onPick}
              />
            ))}
            {takesAnyName && typed !== "" && !isListed && (
              <CommandItem value={typed} onSelect={() => onPick(typed)}>
                Use {typed}
              </CommandItem>
            )}
          </CommandGroup>
        </>
      );
    },
  });
}

type ModelOptionProps = OfferedModel & {
  isPicked: boolean;
  onPick: (id: string) => void;
};

function ModelOption({ id, name, isPicked, onPick }: ModelOptionProps) {
  return (
    <CommandItem value={id} keywords={[name]} onSelect={() => onPick(id)}>
      <span className="flex min-w-0 flex-col">
        <span className="truncate">{name}</span>
        {name !== id && (
          <span className="truncate text-xs text-muted-foreground">{id}</span>
        )}
      </span>
      {isPicked && <Check className="ml-auto" aria-label="In use" />}
    </CommandItem>
  );
}

type ModelNoteProps = {
  children: React.ReactNode;
};

function ModelNote({ children }: ModelNoteProps) {
  return <p className="p-3 text-sm text-muted-foreground">{children}</p>;
}
