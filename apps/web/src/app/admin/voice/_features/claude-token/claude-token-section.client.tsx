"use client";

import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Skeleton } from "@workspace/ui/components/skeleton";
import type { GetVoiceSettingsOutput } from "../../_services/get-voice-settings";
import { ClaudeTokenForm } from "./claude-token-form.client";
import { RemoveClaudeTokenButton } from "./remove-claude-token-button.client";

export function ClaudeTokenSection() {
  const trpc = useTRPC();
  const settingsQuery = useQuery(trpc.admin.voice.getSettings.queryOptions());

  return matchQueryStatus(settingsQuery, {
    Loading: (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    ),
    Errored: (error) => (
      <Alert variant="destructive">
        <AlertTitle>Failed to load the token</AlertTitle>
        <AlertDescription>{getErrorMessage(error)}</AlertDescription>
      </Alert>
    ),
    Empty: (
      <p className="text-sm text-muted-foreground">
        These settings are unavailable.
      </p>
    ),
    Success: ({ data: settings }) => (
      <div className="flex flex-col gap-6">
        <ClaudeTokenStatus token={settings.token} />
        {settings.canStoreToken ? (
          <ClaudeTokenForm hasToken={settings.token !== null} />
        ) : (
          <Alert variant="destructive">
            <AlertDescription>
              Set VOICE_TOKEN_ENCRYPTION_KEY on this instance to save a token
              here.
            </AlertDescription>
          </Alert>
        )}
        <p className="text-sm text-muted-foreground">
          This token is for your own internal use. If your clients talk to the
          assistant, Anthropic&apos;s terms require an API key instead.
        </p>
      </div>
    ),
  });
}

type ClaudeTokenStatusProps = {
  token: GetVoiceSettingsOutput["token"];
};

function ClaudeTokenStatus({ token }: ClaudeTokenStatusProps) {
  if (!token) {
    return (
      <div className="flex flex-col gap-1">
        <span className="font-medium">No token saved</span>
        <span className="text-sm text-muted-foreground">
          The assistant uses the Claude login of the server it runs on, if there
          is one.
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="font-medium">
            Token ending in{" "}
            <span className="font-mono">{token.lastFour ?? "????"}</span>
          </span>
          {token.setAt && (
            <span className="text-sm text-muted-foreground">
              Saved on{" "}
              {token.setAt.toLocaleDateString("en-US", { dateStyle: "medium" })}
            </span>
          )}
        </div>
        <RemoveClaudeTokenButton />
      </div>
      {!token.isReadable && (
        <Alert variant="destructive">
          <AlertDescription>
            This token can no longer be read, because VOICE_TOKEN_ENCRYPTION_KEY
            has changed. Paste it again.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
