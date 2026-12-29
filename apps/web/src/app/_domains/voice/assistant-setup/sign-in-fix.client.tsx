"use client";

import { Button } from "@workspace/ui/components/button";
import { CopyableText } from "@workspace/ui/components/copyable-text";
import { Spinner } from "@workspace/ui/components/spinner";
import { RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { useAssistantSetup } from "./use-assistant-setup";

type SignInFixProps = {
  children: ReactNode;
};

/** What is left to do outside Specify, and a way to look again. */
export function SignInFix({ children }: SignInFixProps) {
  const { setupQuery } = useAssistantSetup();

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-muted-foreground">{children}</p>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => void setupQuery.refetch()}
        disabled={setupQuery.isFetching}
      >
        {setupQuery.isFetching ? <Spinner /> : <RefreshCw />}
        Check again
      </Button>
    </div>
  );
}

type TerminalCommandProps = {
  children: string;
};

export function TerminalCommand({ children }: TerminalCommandProps) {
  return (
    <CopyableText aria-label={`Copy ${children}`}>
      <code className="font-mono text-foreground">{children}</code>
    </CopyableText>
  );
}
