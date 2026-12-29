"use client";

import { getErrorMessage } from "@/utils/error/get-error-message";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@workspace/ui/components/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover";
import { useState } from "react";
import { useForm } from "react-hook-form";
import {
  UpsertFeedbackLinkSchema,
  type UpsertFeedbackLinkInput,
} from "../_services/upsert-feedback-link.schema";

type LinkGitHubItemPopoverProps = {
  /** Attaches the address; a rejection keeps it and shows the reason. */
  onLink: (url: string) => Promise<unknown>;
  /** The button that opens it. */
  children: React.ReactNode;
};

export function LinkGitHubItemPopover({
  onLink,
  children,
}: LinkGitHubItemPopoverProps) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-80"
        aria-label="Link to GitHub"
      >
        <LinkGitHubItemForm
          onLink={async (url) => {
            await onLink(url);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

type LinkGitHubItemFormProps = Pick<LinkGitHubItemPopoverProps, "onLink">;

export function LinkGitHubItemForm({ onLink }: LinkGitHubItemFormProps) {
  const form = useForm<UpsertFeedbackLinkInput>({
    resolver: zodResolver(UpsertFeedbackLinkSchema),
    defaultValues: { url: "" },
  });

  async function onSubmit({ url }: UpsertFeedbackLinkInput) {
    try {
      await onLink(url);
    } catch (error) {
      form.setError("url", { message: getErrorMessage(error) });
    }
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-3"
      >
        <FormField
          control={form.control}
          name="url"
          render={({ field }) => (
            <FormItem>
              <FormLabel>GitHub issue or pull request</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  inputMode="url"
                  autoComplete="off"
                  placeholder="https://github.com/acme/web/pull/12"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button
          type="submit"
          size="sm"
          className="self-end"
          disabled={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? "Linking..." : "Link"}
        </Button>
      </form>
    </Form>
  );
}
