"use client";

import { isCloud } from "@/utils/environment/env";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@workspace/ui/components/item";
import { KeyRound } from "lucide-react";
import type { GetClaudeConnectionOutput } from "../../_services/get-claude-connection";
import { ApiKeyForm } from "./api-key-form.client";
import { ChooseConnection } from "./choose-connection.client";
import { KeyStorageOffAlert } from "./key-storage-off-alert";
import { ServerKeyTip } from "./server-key-tip";

type NoApiKeyConnectionProps = {
  organizationId: string;
  organizationName: string;
  connection: GetClaudeConnectionOutput;
};

/** No key saved for the Organization, and no subscription in use. */
export function NoApiKeyConnection({
  organizationId,
  organizationName,
  connection: { canUpdate, canStore, claudeSubscription },
}: NoApiKeyConnectionProps) {
  // Only a local instance has one to go back to, once it has been removed.
  const canUseSubscription = claudeSubscription !== null;

  if (canUpdate && canUseSubscription) {
    return (
      <ChooseConnection
        organizationId={organizationId}
        organizationName={organizationName}
        canStore={canStore}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Item className="items-start p-0">
        <ItemMedia variant="icon">
          <KeyRound />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>
            {canUseSubscription ? "No Claude connection" : "No API key"}
          </ItemTitle>
          <ItemDescription className="line-clamp-none">
            {describeNextStep({ canUpdate, canUseSubscription })}
            {!isCloud() && <ServerKeyTip />}
          </ItemDescription>
        </ItemContent>
      </Item>
      {canUpdate &&
        (canStore ? (
          <ApiKeyForm organizationId={organizationId} replaces={false} />
        ) : (
          <KeyStorageOffAlert />
        ))}
      {/* Without it, a subscription looks missing on any other address. */}
      {canUpdate && !isCloud() && (
        <p className="text-sm text-muted-foreground">
          A Claude subscription works only when Specify runs in development on
          your own computer, at localhost or 127.0.0.1.
        </p>
      )}
    </div>
  );
}

type NextStepInput = {
  canUpdate: boolean;
  canUseSubscription: boolean;
};

function describeNextStep({ canUpdate, canUseSubscription }: NextStepInput) {
  if (canUpdate) return "Add a Claude API key to run the voice assistant.";
  if (canUseSubscription) {
    return "An owner or admin can choose the Claude subscription or add an API key.";
  }
  return "An owner or admin can add a Claude API key.";
}
