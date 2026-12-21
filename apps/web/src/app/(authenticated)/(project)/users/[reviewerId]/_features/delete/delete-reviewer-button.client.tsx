"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@workspace/ui/components/alert-dialog";
import { Button } from "@workspace/ui/components/button";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

type DeleteReviewerButtonProps = {
  reviewerId: string;
  reviewerName: string;
  onDeleted: () => void;
};

export function DeleteReviewerButton({
  reviewerId,
  reviewerName,
  onDeleted,
}: DeleteReviewerButtonProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const deleteReviewer = useMutation(
    trpc.authenticated.projects.reviewer.delete.mutationOptions({
      onSuccess: () => {
        toast.success("User deleted.");
        // Leaves first: refetching the page of a deleted User would fail.
        onDeleted();
        void queryClient.invalidateQueries({
          queryKey: trpc.authenticated.projects.reviewer.list.pathKey(),
        });
      },
      onError: (error) => {
        toast.error(error.message);
      },
    }),
  );

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="text-destructive hover:text-destructive"
        >
          <Trash2 className="size-4" />
          Delete
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete user</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to permanently delete{" "}
            <span className="font-medium">{reviewerName}</span>? Their comments,
            conversations and token usage are deleted too. This cannot be
            undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => deleteReviewer.mutate({ reviewerId })}
            variant="destructive"
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
