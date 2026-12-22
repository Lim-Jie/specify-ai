"use client";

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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import { format } from "date-fns";
import { CalendarCog } from "lucide-react";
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
};

export function BillingSettingsDialog({
  organizationId,
  billingStartsAt,
}: BillingSettingsDialogProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <CalendarCog className="size-4" />
          Billing cycle
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Billing cycle</DialogTitle>
          <DialogDescription>
            Each billing month starts on this day, at this time. Limits reset
            then.
          </DialogDescription>
        </DialogHeader>
        <BillingSettingsForm
          organizationId={organizationId}
          billingStartsAt={billingStartsAt}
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
  onSaved,
}: BillingSettingsFormProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const updateSettings = useMutation(
    trpc.authenticated.usage.updateSettings.mutationOptions({
      onSuccess: async () => {
        // A User's own cost is counted in the same billing month.
        await Promise.all(
          [
            trpc.authenticated.usage.pathKey(),
            trpc.authenticated.projects.reviewer.pathKey(),
          ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
        );
        toast.success("Billing cycle saved.");
        onSaved();
      },
      onError: (error) => {
        form.setError("root", { message: error.message });
      },
    }),
  );

  const form = useForm<UpdateUsageSettingsInput>({
    resolver: zodResolver(UpdateUsageSettingsSchema),
    defaultValues: { organizationId, billingStartsAt },
  });

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((data) => updateSettings.mutate(data))}
        className="flex flex-col gap-5"
      >
        {form.formState.errors.root && (
          <Alert variant="destructive">
            <AlertTitle>Failed to save the billing cycle</AlertTitle>
            <AlertDescription>
              {form.formState.errors.root.message}
            </AlertDescription>
          </Alert>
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
        <div className="flex justify-end gap-2">
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </DialogClose>
          <ActionButton pending={updateSettings.isPending}>Save</ActionButton>
        </div>
      </form>
    </Form>
  );
}
