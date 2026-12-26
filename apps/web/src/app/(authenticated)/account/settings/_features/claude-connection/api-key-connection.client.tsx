"use client";

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Button } from "@workspace/ui/components/button";
import { ClaudeIcon } from "@workspace/ui/components/icons/claude-icon";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@workspace/ui/components/item";
import type { GetClaudeConnectionOutput } from "../../_services/get-claude-connection";
import { ApiKeyDialog } from "./api-key-dialog.client";
import { RemoveApiKeyButton } from "./remove-api-key-button.client";

type ApiKeyConnectionProps = {
  organizationId: string;
  organizationName: string;
  connection: GetClaudeConnectionOutput;
  apiKey: NonNullable<GetClaudeConnectionOutput["apiKey"]>;
};

export function ApiKeyConnection({
  organizationId,
  organizationName,
  connection: { canUpdate, canStore, claudeSubscription },
  apiKey,
}: ApiKeyConnectionProps) {
  return (
    <div className="flex flex-col gap-4">
      <Item className="items-start p-0">
        <ItemMedia variant="icon">
          <ClaudeIcon />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>Claude API key</ItemTitle>
          <ItemDescription>
            Ending in <span className="font-mono">{apiKey.lastFour}</span>.
            Added{" "}
            {apiKey.savedAt.toLocaleDateString("en-US", {
              dateStyle: "medium",
            })}
            .
          </ItemDescription>
        </ItemContent>
        {canUpdate && (
          <ItemActions>
            {canStore && (
              <ApiKeyDialog
                organizationId={organizationId}
                organizationName={organizationName}
                replaces={{ keyEnding: apiKey.lastFour }}
                trigger={
                  <Button variant="outline" size="sm">
                    Replace
                  </Button>
                }
              />
            )}
            <RemoveApiKeyButton
              organizationId={organizationId}
              organizationName={organizationName}
              fallsBackToSubscription={claudeSubscription?.isRemoved === false}
            />
          </ItemActions>
        )}
      </Item>
      {!apiKey.isReadable && (
        <Alert variant="destructive">
          <AlertTitle>This key can no longer be read</AlertTitle>
          <AlertDescription>
            The server&apos;s encryption key changed, so the voice assistant is
            off. {describeUnreadableKeyFix({ canUpdate, canStore })}
          </AlertDescription>
        </Alert>
      )}
      {/* The key always comes first, so the way back is to remove it. */}
      {canUpdate && claudeSubscription && (
        <p className="text-sm text-muted-foreground">
          {claudeSubscription.isRemoved
            ? "To use your Claude subscription, remove this key, then select Use subscription."
            : "Remove this key to use your Claude subscription."}
        </p>
      )}
    </div>
  );
}

type UnreadableKeyFixProps = {
  canUpdate: boolean;
  canStore: boolean;
};

function describeUnreadableKeyFix({
  canUpdate,
  canStore,
}: UnreadableKeyFixProps) {
  if (!canUpdate) return "An owner or admin can replace the key.";
  if (canStore) return "Replace the key to turn it back on.";
  return "Set VOICE_TOKEN_ENCRYPTION_KEY in the server's environment, then replace the key.";
}
