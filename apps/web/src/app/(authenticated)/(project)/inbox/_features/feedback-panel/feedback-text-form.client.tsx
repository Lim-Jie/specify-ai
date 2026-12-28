"use client";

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
import { Textarea } from "@workspace/ui/components/textarea";
import type { FeedbackTextFormState } from "./use-feedback-text-form";

type FeedbackTextFormProps = {
  textForm: FeedbackTextFormState;
  hasLinkedIssues: boolean;
};

/** The title and description of a Feedback as fields, in their own place. */
export function FeedbackTextForm({
  textForm: { form, isSaving, save, cancel },
  hasLinkedIssues,
}: FeedbackTextFormProps) {
  const problem = form.formState.errors.root?.message;

  return (
    <Form {...form}>
      <form
        aria-label="Edit item"
        className="flex flex-col gap-4"
        onSubmit={(event) => void save(event)}
      >
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Title</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                {/* Grows with the text, but Save stays in reach. */}
                <Textarea className="max-h-[50svh] min-h-28" {...field} />
              </FormControl>
              {hasLinkedIssues && (
                <FormDescription className="text-xs">
                  Linked issues keep the text they have.
                </FormDescription>
              )}
              <FormMessage />
            </FormItem>
          )}
        />
        {problem && (
          <p role="alert" className="text-sm text-destructive">
            {problem}
          </p>
        )}
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={isSaving}>
            Save
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSaving}
            onClick={cancel}
          >
            Cancel
          </Button>
        </div>
      </form>
    </Form>
  );
}
