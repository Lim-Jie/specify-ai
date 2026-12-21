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
import { KeyRound } from "lucide-react";
import { toast } from "sonner";

type ReplaceReviewerPinButtonProps = {
  reviewer: { id: string; name: string; pin: string | null };
};

export function ReplaceReviewerPinButton({
  reviewer,
}: ReplaceReviewerPinButtonProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const replacePin = useMutation(
    trpc.authenticated.projects.reviewer.replacePin.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey: trpc.authenticated.projects.reviewer.pathKey(),
        });
        toast.success("PIN created.");
      },
      onError: (error) => {
        toast.error(error.message);
      },
    }),
  );
  const handleReplace = () => replacePin.mutate({ reviewerId: reviewer.id });

  // A first PIN takes nothing away, so there is nothing to confirm.
  if (!reviewer.pin) {
    return (
      <Button
        variant="ghost"
        size="sm"
        disabled={replacePin.isPending}
        onClick={handleReplace}
      >
        <KeyRound className="size-4" />
        Create PIN
      </Button>
    );
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="sm" disabled={replacePin.isPending}>
          <KeyRound className="size-4" />
          New PIN
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Create a new PIN</AlertDialogTitle>
          <AlertDialogDescription>
            The current PIN of{" "}
            <span className="font-medium">{reviewer.name}</span> stops working,
            and Specify switches off in every browser where they used it. Send
            them the new one.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleReplace}>
            Create PIN
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
