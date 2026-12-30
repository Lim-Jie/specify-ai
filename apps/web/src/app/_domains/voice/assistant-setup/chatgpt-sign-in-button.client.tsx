"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@workspace/ui/components/button";
import { OpenAiIcon } from "@workspace/ui/components/icons/openai-icon";
import { Spinner } from "@workspace/ui/components/spinner";
import { toast } from "sonner";
import { CHATGPT_RETURN_PARAM } from "../_helpers/chatgpt-return";

type ChatGptSignInButtonProps = {
  organizationId: string;
  /** Whether an account signed in before, which it goes on with. */
  hasAccount: boolean;
};

/** Leaves for OpenAI, and comes back to the page it was pressed on. */
export function ChatGptSignInButton({
  organizationId,
  hasAccount,
}: ChatGptSignInButtonProps) {
  const trpc = useTRPC();
  const signIn = useMutation(
    trpc.authenticated.integrations.assistant.createChatGptSignIn.mutationOptions(
      {
        onSuccess: ({ url }) => window.location.assign(url),
        onError: (error) => {
          toast.error(error.message);
        },
      },
    ),
  );
  // The browser is on its way out, so a second press would start another one.
  const isLeaving = signIn.isPending || signIn.isSuccess;
  const leave = (isNewAccount: boolean) =>
    signIn.mutate({ organizationId, isNewAccount, returnTo: getReturnPath() });

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        disabled={isLeaving}
        onClick={() => leave(false)}
        // Black in both themes: it is OpenAI's own button.
        className="border border-transparent bg-black text-white hover:bg-black/85 dark:border-border"
      >
        {isLeaving ? <Spinner /> : <OpenAiIcon aria-hidden />}
        Continue with ChatGPT
      </Button>
      {hasAccount && (
        <Button
          variant="ghost"
          size="sm"
          disabled={isLeaving}
          onClick={() => leave(true)}
        >
          Use another account
        </Button>
      )}
    </div>
  );
}

function getReturnPath() {
  const url = new URL(window.location.href);
  // How the last sign-in ended.
  url.searchParams.delete(CHATGPT_RETURN_PARAM);
  return `${url.pathname}${url.search}`;
}
