"use client";

import { InfoTip } from "@/app/_components/info-tip.client";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ActionButton } from "@workspace/ui/components/action-button";
import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import { format } from "date-fns";
import { CalendarClock } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  type UpdateUsageSettingsInput,
  UpdateUsageSettingsSchema,
} from "../../_services/update-usage-settings.schema";

type BillingSettingsDialogProps = {
  organizationId: string;
  billingStartsAt: Date;
  usdToMyr: number;
};

export function BillingSettingsDialog({
  organizationId,
  billingStartsAt,
  usdToMyr,
}: BillingSettingsDialogProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <CalendarClock className="size-4" />
          Billing month
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Billing month</DialogTitle>
          <DialogDescription>
            Each billing month starts on this day, at this time.
          </DialogDescription>
        </DialogHeader>
        <BillingSettingsForm
          organizationId={organizationId}
          billingStartsAt={billingStartsAt}
          usdToMyr={usdToMyr}
          onSaved={() => setIsOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

type BillingSettingsFormProps = BillingSettingsDialogProps & {
  onSaved: () => void;
};

// What a `datetime-local` input reads and writes: local time, no zone.
const INPUT_FORMAT = "yyyy-MM-dd'T'HH:mm";

function BillingSettingsForm({
  organizationId,
  billingStartsAt,
  usdToMyr,
  onSaved,
}: BillingSettingsFormProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const updateSettings = useMutation(
    trpc.authenticated.console.updateSettings.mutationOptions({
      onSuccess: async () => {
        // A User's own cost is shown at the same rate.
        await Promise.all(
          [
            trpc.authenticated.console.pathKey(),
            trpc.authenticated.projects.reviewer.pathKey(),
          ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
        );
        toast.success("Billing month saved.");
        onSaved();
      },
      onError: (error) => {
        form.setError("root", { message: error.message });
      },
    }),
  );

  const form = useForm<UpdateUsageSettingsInput>({
    resolver: zodResolver(UpdateUsageSettingsSchema),
    defaultValues: { organizationId, billingStartsAt, usdToMyr },
  });

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((data) => updateSettings.mutate(data))}
        className="flex flex-col gap-5"
      >
        {form.formState.errors.root && (
          <p className="text-sm text-destructive">
            {form.formState.errors.root.message}
          </p>
        )}
        <FormField
          control={form.control}
          name="billingStartsAt"
          render={({ field: { value, onChange, ...field } }) => (
            <FormItem>
              <FormLabel>Starts on</FormLabel>
              <FormControl>
                <Input
                  type="datetime-local"
                  disabled={updateSettings.isPending}
                  {...field}
                  // Uncontrolled: a half-typed date reads as no date at all.
                  defaultValue={format(value, INPUT_FORMAT)}
                  onChange={(event) => onChange(new Date(event.target.value))}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="usdToMyr"
          render={({ field: { value, onChange, ...field } }) => (
            <FormItem>
              <FormLabel>
                Ringgit per US dollar
                <InfoTip label="What the rate is for">
                  Claude is priced in US dollars. Every cost is shown in ringgit
                  at this rate.
                </InfoTip>
              </FormLabel>
              <FormControl>
                <Input
                  type="number"
                  inputMode="decimal"
                  step="0.0001"
                  min={0}
                  disabled={updateSettings.isPending}
                  {...field}
                  defaultValue={value}
                  onChange={(event) => onChange(event.target.valueAsNumber)}
                />
              </FormControl>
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
