"use client";

import { Button } from "@workspace/ui/components/button";
import { ClaudeCodeIcon } from "@workspace/ui/components/icons/claude-code-icon";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@workspace/ui/components/item";
import { Separator } from "@workspace/ui/components/separator";
import { KeyRound } from "lucide-react";
import { ApiKeyDialog } from "./api-key-dialog.client";
import { UseClaudeSubscriptionButton } from "./claude-subscription-buttons.client";
import { InfoTipInline } from "./info-tip-inline";
import { KeyStorageOffAlert } from "./key-storage-off-alert";
import { ServerKeyTip } from "./server-key-tip";

type ChooseConnectionProps = {
  organizationId: string;
  organizationName: string;
  canStore: boolean;
};

/**
 * For owners and admins of a local instance, once the Claude subscription has
 * been removed and while no key is saved: both ways to connect, side by side.
 */
export function ChooseConnection({
  organizationId,
  organizationName,
  canStore,
}: ChooseConnectionProps) {
  return (
    <div className="flex flex-col gap-4">
      <Item className="items-start p-0">
        <ItemMedia variant="icon">
          <ClaudeCodeIcon />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>Claude subscription</ItemTitle>
          <ItemDescription className="line-clamp-none">
            Uses this computer&apos;s Claude Code sign-in.
            <InfoTipInline label="How this sign-in is used">
              For your own use only, under Anthropic&apos;s terms. Specify never
              sees the sign-in.
            </InfoTipInline>
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <UseClaudeSubscriptionButton organizationId={organizationId} />
        </ItemActions>
      </Item>
      <Separator />
      <Item className="items-start p-0">
        <ItemMedia variant="icon">
          <KeyRound />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>Claude API key</ItemTitle>
          <ItemDescription className="line-clamp-none">
            Used instead of the subscription once added.
            <ServerKeyTip />
          </ItemDescription>
        </ItemContent>
        {canStore && (
          <ItemActions>
            <ApiKeyDialog
              organizationId={organizationId}
              organizationName={organizationName}
              replaces={null}
              trigger={
                <Button variant="outline" size="sm">
                  Add key
                </Button>
              }
            />
          </ItemActions>
        )}
      </Item>
      {!canStore && <KeyStorageOffAlert />}
    </div>
  );
}
