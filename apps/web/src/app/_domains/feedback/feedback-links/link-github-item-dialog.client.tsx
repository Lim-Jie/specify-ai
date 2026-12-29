"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog";
import { LinkGitHubItemForm } from "./link-github-item-popover.client";
import { useFeedbackLinkMutations } from "./use-feedback-link-mutations";

type LinkGitHubItemDialogProps = {
  feedback: { id: string; ticketId: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** What takes the focus back once it closes. */
  returnFocusRef: React.RefObject<HTMLElement | null>;
};

/** Attaches a GitHub issue or pull request to a Feedback, its first one included. */
export function LinkGitHubItemDialog({
  feedback,
  open,
  onOpenChange,
  returnFocusRef,
}: LinkGitHubItemDialogProps) {
  const { addLink } = useFeedbackLinkMutations();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusRef.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>Link {feedback.ticketId} to GitHub</DialogTitle>
          <DialogDescription>
            The link shows in this panel and on Home.
          </DialogDescription>
        </DialogHeader>
        <LinkGitHubItemForm
          onLink={async (url) => {
            await addLink.mutateAsync({ feedbackId: feedback.id, url });
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
