"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@workspace/ui/components/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip";
import { Copy } from "lucide-react";
import { toast } from "sonner";

type CopyFeedbackMarkdownProps = {
  projectId: string;
  feedbackId: string;
  /** Names the button in a tooltip instead, where it stands beside text. */
  isIconOnly?: boolean;
};

export function CopyFeedbackMarkdown({
  projectId,
  feedbackId,
  isIconOnly = false,
}: CopyFeedbackMarkdownProps) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  const copyMutation = useMutation({
    mutationFn: async () => {
      // Always the current document: the steps may have been derived since.
      const markdown = queryClient.fetchQuery({
        ...trpc.authenticated.projects.feedback.getMarkdown.queryOptions({
          projectId,
          feedbackId,
        }),
        staleTime: 0,
      });
      const [fetched, copied] = await Promise.allSettled([
        markdown,
        writeToClipboard(markdown),
      ]);
      if (fetched.status === "rejected") {
        throw new Error(getErrorMessage(fetched.reason));
      }
      if (copied.status === "rejected") {
        throw new Error("Could not copy the markdown to the clipboard.");
      }
    },
    onSuccess: () => toast.success("Markdown copied."),
    onError: (error) => toast.error(error.message),
  });

  const label = "Copy markdown";
  const buttonProps = {
    type: "button",
    disabled: copyMutation.isPending,
    onClick: () => copyMutation.mutate(),
  } as const;

  if (!isIconOnly) {
    return (
      <Button {...buttonProps} variant="outline" size="sm">
        <Copy />
        {label}
      </Button>
    );
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          {...buttonProps}
          variant="ghost"
          size="icon-sm"
          // Its icon, not its box, ends where the text under it does.
          className="-mr-2 text-muted-foreground"
          aria-label={label}
        >
          <Copy />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Hands the clipboard a pending value so Safari keeps the click's user
 * activation while the document is fetched; `writeText` after an `await`
 * would be refused there.
 */
async function writeToClipboard(text: Promise<string>) {
  if (typeof ClipboardItem === "undefined") {
    await navigator.clipboard.writeText(await text);
    return;
  }
  await navigator.clipboard.write([
    new ClipboardItem({
      "text/plain": text.then(
        (value) => new Blob([value], { type: "text/plain" }),
      ),
    }),
  ]);
}
