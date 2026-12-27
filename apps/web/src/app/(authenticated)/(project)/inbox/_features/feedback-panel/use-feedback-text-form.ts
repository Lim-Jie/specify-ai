import type { ListFeedbackOutput } from "@/app/(authenticated)/(project)/inbox/_services/list-feedback";
import {
  type UpdateFeedbackTextInput,
  UpdateFeedbackTextSchema,
} from "@/app/(authenticated)/(project)/inbox/_services/update-feedback-text.schema";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { splitComment } from "@workspace/widget-core";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useRefreshFeedback } from "./use-refresh-feedback";

type FeedbackItem = ListFeedbackOutput[number];

// Without a note, the panel shows what was said first, or a label. The first
// makes a title to start from, the second does not.
function toFormValues({
  id,
  comment,
  titleSource,
}: FeedbackItem): UpdateFeedbackTextInput {
  if (titleSource === "note") {
    return { feedbackId: id, previousText: comment, ...splitComment(comment) };
  }
  return {
    feedbackId: id,
    previousText: "",
    title: titleSource === "firstSentence" ? comment : "",
    description: "",
  };
}

/** The edit of a Feedback's title and description, begun from its menu. */
export function useFeedbackTextForm(feedback: FeedbackItem) {
  const trpc = useTRPC();
  const refreshFeedback = useRefreshFeedback();
  const [isEditing, setIsEditing] = useState(false);
  const form = useForm<UpdateFeedbackTextInput>({
    resolver: zodResolver(UpdateFeedbackTextSchema),
    defaultValues: toFormValues(feedback),
  });
  const { isDirty } = form.formState;

  const updateText = useMutation(
    trpc.authenticated.projects.feedback.updateText.mutationOptions({
      onSuccess: async () => {
        // First, so the old text is not shown again in between.
        await refreshFeedback();
        setIsEditing(false);
      },
      onError: (error) =>
        form.setError("root", {
          message: error.message || "Your changes could not be saved.",
        }),
    }),
  );

  return {
    form,
    isEditing,
    isSaving: updateText.isPending,
    hasUnsavedText: isEditing && isDirty,
    start: () => {
      if (isEditing) return;
      form.reset(toFormValues(feedback));
      setIsEditing(true);
    },
    cancel: () => {
      if (!updateText.isPending) setIsEditing(false);
    },
    save: form.handleSubmit((values) => {
      if (isDirty) updateText.mutate(values);
      else setIsEditing(false);
    }),
    askToSave: () =>
      form.setError("root", { message: "Save or cancel your changes first." }),
  };
}

export type FeedbackTextFormState = ReturnType<typeof useFeedbackTextForm>;
