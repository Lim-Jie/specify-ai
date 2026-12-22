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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import { Skeleton } from "@workspace/ui/components/skeleton";
import type { GetAnthropicApiKeyOutput } from "../../_services/get-anthropic-api-key";
import { AnthropicApiKeyForm } from "./anthropic-api-key-form.client";
import { RemoveAnthropicApiKeyButton } from "./remove-anthropic-api-key-button.client";

// The developer guides link here, as /console#anthropic-api-key.
const ANCHOR = "anthropic-api-key";

type AnthropicApiKeyCardProps = {
  organizationId: string;
};

export function AnthropicApiKeyCard({
  organizationId,
}: AnthropicApiKeyCardProps) {
  const trpc = useTRPC();
  const keyQuery = useQuery(
    trpc.authenticated.console.getAnthropicApiKey.queryOptions({
      organizationId,
    }),
  );

  return (
    <Card id={ANCHOR} className="scroll-mt-20 lg:max-w-lg">
      <CardHeader>
        <CardTitle>Anthropic API key</CardTitle>
        <CardDescription>
          The voice assistant of every project in this organization runs on this
          key. Anthropic bills its usage to the key&apos;s account.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {matchQueryStatus(keyQuery, {
          Loading: (
            <div className="flex flex-col gap-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ),
          Errored: (error) => (
            <Alert variant="destructive">
              <AlertTitle>Failed to load the API key</AlertTitle>
              <AlertDescription>{getErrorMessage(error)}</AlertDescription>
            </Alert>
          ),
          Empty: (
            <p className="text-sm text-muted-foreground">
              The API key is unavailable.
            </p>
          ),
          Success: ({ data }) => (
            <AnthropicApiKeyDetails
              organizationId={organizationId}
              details={data}
            />
          ),
        })}
      </CardContent>
    </Card>
  );
}

type AnthropicApiKeyDetailsProps = {
  organizationId: string;
  details: GetAnthropicApiKeyOutput;
};

function AnthropicApiKeyDetails({
  organizationId,
  details: { key, canUpdate, canStore },
}: AnthropicApiKeyDetailsProps) {
  return (
    <div className="flex flex-col gap-6">
      {key ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <span className="font-medium">
                Key ending in <span className="font-mono">{key.lastFour}</span>
              </span>
              <span className="text-sm text-muted-foreground">
                Saved on{" "}
                {key.savedAt.toLocaleDateString("en-US", {
                  dateStyle: "medium",
                })}
              </span>
            </div>
            {canUpdate && (
              <RemoveAnthropicApiKeyButton organizationId={organizationId} />
            )}
          </div>
          {!key.isReadable && (
            <Alert variant="destructive">
              <AlertDescription>
                This key can no longer be read, because
                VOICE_TOKEN_ENCRYPTION_KEY has changed. Paste it again.
              </AlertDescription>
            </Alert>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <span className="font-medium">No key saved</span>
          <span className="text-sm text-muted-foreground">
            Add one to turn on the voice assistant. When Specify runs on your
            own computer, it uses your Claude Code sign-in instead.
          </span>
        </div>
      )}
      {!canUpdate && (
        <p className="text-sm text-muted-foreground">
          Only owners and admins can change it.
        </p>
      )}
      {canUpdate &&
        (canStore ? (
          <AnthropicApiKeyForm
            organizationId={organizationId}
            hasKey={key !== null}
          />
        ) : (
          <Alert variant="destructive">
            <AlertDescription>
              Set VOICE_TOKEN_ENCRYPTION_KEY on this instance to save a key
              here.
            </AlertDescription>
          </Alert>
        ))}
    </div>
  );
}
