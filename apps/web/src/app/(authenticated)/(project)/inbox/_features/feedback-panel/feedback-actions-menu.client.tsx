"use client";

import type { ListFeedbackOutput } from "@/app/(authenticated)/(project)/inbox/_services/list-feedback";
import { LinkGitHubItemDialog } from "@/app/_domains/feedback/feedback-links/link-github-item-dialog.client";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog";
import { Button } from "@workspace/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { GithubIcon } from "@workspace/ui/components/icons/github-icon";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { getDeleteFeedbackNotice } from "../../_helpers/delete-feedback-notice";
import { useDeleteFeedback } from "./use-delete-feedback";
import type { FeedbackTextFormState } from "./use-feedback-text-form";

type FeedbackActionsMenuProps = {
  feedback: ListFeedbackOutput[number];
  textForm: FeedbackTextFormState;
  onEdit: () => void;
  onDeleted: () => void;
  className?: string;
};

/** What is seldom done to a Feedback: editing its text, linking and deleting it. */
export function FeedbackActionsMenu({
  feedback,
  textForm,
  onEdit,
  onDeleted,
  className,
}: FeedbackActionsMenuProps) {
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isLinkOpen, setIsLinkOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const deleteFeedback = useDeleteFeedback({
    ticketId: feedback.ticketId,
    onDeleted,
  });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={menuButtonRef}
            variant="ghost"
            size="icon-sm"
            className={className}
            disabled={deleteFeedback.isPending}
            aria-label="Item actions"
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          // To the field rather than back to the button, once editing.
          onCloseAutoFocus={(event) => {
            if (!textForm.isEditing) return;
            event.preventDefault();
            textForm.form.setFocus("title");
          }}
        >
          <DropdownMenuItem onSelect={onEdit}>
            <Pencil />
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setIsLinkOpen(true)}>
            <GithubIcon />
            Link to GitHub
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => setIsDeleteOpen(true)}
          >
            <Trash2 />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <LinkGitHubItemDialog
        feedback={feedback}
        open={isLinkOpen}
        onOpenChange={setIsLinkOpen}
        returnFocusRef={menuButtonRef}
      />

      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {feedback.ticketId}?</AlertDialogTitle>
            <AlertDialogDescription>
              {getDeleteFeedbackNotice(feedback)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => deleteFeedback.mutate({ feedbackId: feedback.id })}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
