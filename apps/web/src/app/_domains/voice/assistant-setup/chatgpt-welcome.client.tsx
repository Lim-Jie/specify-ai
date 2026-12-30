"use client";

import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog";
import { OpenAiIcon } from "@workspace/ui/components/icons/openai-icon";
import { useSearchParams } from "next/navigation";
import {
  CHATGPT_RETURN_PARAM,
  isChatGptWelcome,
} from "../_helpers/chatgpt-return";
import { CHATGPT_USAGE_URL } from "./chatgpt-plan-note";
import { useAssistantSetup } from "./use-assistant-setup";

/** Said once, after the first sign-in: what uses the plan, and where to see it. */
export function ChatGptWelcome() {
  const isWelcome = isChatGptWelcome(
    useSearchParams().get(CHATGPT_RETURN_PARAM),
  );
  const { setupQuery } = useAssistantSetup();
  // Anyone can write the address, so the plan has to be in use as well.
  const isRunning = setupQuery.data?.subscriptions?.chatGpt.isReady ?? false;

  return (
    <Dialog open={isWelcome && isRunning} onOpenChange={forgetReturn}>
      <DialogContent className="sm:max-w-sm" showCloseButton={false}>
        <DialogHeader className="items-center sm:text-center">
          <OpenAiIcon className="mb-2 size-8" aria-hidden />
          <DialogTitle>You&apos;re using your ChatGPT plan</DialogTitle>
          <DialogDescription>
            Eligible requests of the voice assistant use your ChatGPT plan. You
            can manage your usage in{" "}
            <a
              href={CHATGPT_USAGE_URL}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-4 hover:text-foreground"
            >
              ChatGPT settings
            </a>
            .
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="sm:justify-center">
          <Button onClick={forgetReturn} className="w-full">
            Got it
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// A reload must not say it again. Next.js follows the address without a request.
function forgetReturn() {
  const url = new URL(window.location.href);
  url.searchParams.delete(CHATGPT_RETURN_PARAM);
  window.history.replaceState(null, "", url);
}
