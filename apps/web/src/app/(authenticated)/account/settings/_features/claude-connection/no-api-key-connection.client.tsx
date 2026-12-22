"use client";

import { InfoTipInline } from "./info-tip-inline";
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
import { UseClaudeSubscriptionButton } from "./claude-subscription-buttons.client";
import { KeyStorageOffAlert } from "./key-storage-off-alert";

type NoApiKeyConnectionProps = {
  organizationId: string;
  organizationName: string;
  connection: GetClaudeConnectionOutput;
};

/** No key saved for the Organization, and no subscription in use. */
export function NoApiKeyConnection({
  organizationId,
  connection: { canUpdate, canStore, claudeSubscription },
}: NoApiKeyConnectionProps) {
  return (
    <div className="flex flex-col gap-4">
      <Item className="items-start p-0">
        <ItemMedia variant="icon">
          <KeyRound />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>No API key</ItemTitle>
          <ItemDescription className="line-clamp-none">
            {canUpdate
              ? "Add a Claude API key to run the voice assistant."
              : "An owner or admin can add a Claude API key."}
            {/* Only a self-hosted voice server may carry a key of its own. */}
            {!isCloud() && (
              <InfoTipInline label="When no key is saved">
                A key set on the voice server is used instead, if there is one.
              </InfoTipInline>
            )}
          </ItemDescription>
        </ItemContent>
      </Item>
      {canUpdate &&
        (canStore ? (
          <ApiKeyForm organizationId={organizationId} replaces={false} />
        ) : (
          <KeyStorageOffAlert />
        ))}
      {/* Only a local instance offers it, once it has been removed. */}
      {canUpdate && claudeSubscription?.isRemoved && (
        <UseClaudeSubscriptionButton organizationId={organizationId} />
      )}
    </div>
  );
}
