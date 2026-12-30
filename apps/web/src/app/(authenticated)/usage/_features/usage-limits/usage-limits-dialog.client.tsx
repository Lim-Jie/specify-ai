"use client";

import {
  hasUsageLimit,
  type UsageLimits,
} from "@/app/_domains/voice/_helpers/usage-limits";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ActionButton } from "@workspace/ui/components/action-button";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@workspace/ui/components/input-group";
import { Gauge } from "lucide-react";
import { useState } from "react";
import { type Control, useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  type UpdateUsageLimitsInput,
  UpdateUsageLimitsSchema,
} from "../../_services/update-usage-limits.schema";

type UsageLimitsDialogProps = {
  organizationId: string;
  limits: UsageLimits;
};

export function UsageLimitsDialog({
  organizationId,
  limits,
}: UsageLimitsDialogProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Gauge className="size-4" />
          {hasUsageLimit(limits) ? "Edit limits" : "Set limits"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Monthly limits</DialogTitle>
          <DialogDescription>
            Any limit reached stops the voice assistant in every project until
            the next billing month. An answer in progress may run slightly over.
          </DialogDescription>
        </DialogHeader>
        <UsageLimitsForm
          organizationId={organizationId}
          limits={limits}
          onSaved={() => setIsOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

type UsageLimitsFormProps = UsageLimitsDialogProps & {
  onSaved: () => void;
};

const MILLION = 1_000_000;

function UsageLimitsForm({
  organizationId,
  limits,
  onSaved,
}: UsageLimitsFormProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const updateLimits = useMutation(
    trpc.authenticated.usage.updateLimits.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey: trpc.authenticated.usage.pathKey(),
        });
        toast.success("Limits saved.");
        onSaved();
      },
      onError: (error) => {
        form.setError("root", { message: error.message });
      },
    }),
  );

  const form = useForm<UpdateUsageLimitsInput>({
    resolver: zodResolver(UpdateUsageLimitsSchema),
    defaultValues: { organizationId, ...limits },
  });

  const fieldProps = {
    control: form.control,
    disabled: updateLimits.isPending,
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((data) => updateLimits.mutate(data))}
        className="flex flex-col gap-5"
      >
        {form.formState.errors.root && (
          <Alert variant="destructive">
            <AlertTitle>Failed to save the limits</AlertTitle>
            <AlertDescription>
              {form.formState.errors.root.message}
            </AlertDescription>
          </Alert>
        )}
        <LimitField
          {...fieldProps}
          name="costUsd"
          label="Estimated cost"
          hint="Leaves out answers of models without a known price. To cap those, limit the tokens."
          prefix="$"
        />
        <LimitField
          {...fieldProps}
          name="inputTokens"
          label="Tokens in"
          hint="Includes cached tokens."
          suffix="million"
          scale={MILLION}
        />
        <LimitField
          {...fieldProps}
          name="outputTokens"
          label="Tokens out"
          suffix="million"
          scale={MILLION}
        />
        <div className="flex justify-end gap-2">
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </DialogClose>
          <ActionButton pending={updateLimits.isPending}>
            Save limits
          </ActionButton>
        </div>
      </form>
    </Form>
  );
}

type LimitFieldProps = {
  control: Control<UpdateUsageLimitsInput>;
  disabled: boolean;
  name: keyof UsageLimits;
  label: string;
  hint?: string;
  prefix?: string;
  suffix?: string;
  /** What one unit typed in is worth: a million, for tokens. */
  scale?: number;
};

function LimitField({
  control,
  disabled,
  name,
  label,
  hint,
  prefix,
  suffix,
  scale = 1,
}: LimitFieldProps) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field: { value, onChange, ...field } }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <InputGroup>
            {prefix && (
              <InputGroupAddon>
                <InputGroupText>{prefix}</InputGroupText>
              </InputGroupAddon>
            )}
            <FormControl>
              <InputGroupInput
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                placeholder="No limit"
                disabled={disabled}
                {...field}
                // Uncontrolled: "0." typed halfway must not be rewritten.
                defaultValue={value === null ? "" : value / scale}
                onChange={(event) =>
                  onChange(readLimit(event.target.value, scale))
                }
              />
            </FormControl>
            {suffix && (
              <InputGroupAddon align="inline-end">
                <InputGroupText>{suffix}</InputGroupText>
              </InputGroupAddon>
            )}
          </InputGroup>
          {hint && <FormDescription>{hint}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function readLimit(typed: string, scale: number): number | null {
  if (typed.trim() === "") return null;
  const amount = Number(typed) * scale;
  // 0.1 million is 100000.00000000001 in floating point.
  return scale === 1 ? amount : Math.round(amount);
}
