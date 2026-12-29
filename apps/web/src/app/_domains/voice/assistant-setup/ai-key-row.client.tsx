"use client";

import { Button } from "@workspace/ui/components/button";
import { formatSavedDate } from "../_helpers/format-saved-date";
import { AI_PROVIDER_FACTS } from "../_helpers/ai-providers";
import type { GetAssistantSetupOutput } from "../_services/get-assistant-setup";
import type { AssistantSetupProps } from "./assistant-setup-loader.client";
import {
  RemoveConnectionButton,
  UseConnectionButton,
} from "./connection-buttons.client";
import { ConnectionIcon } from "./connection-icon";
import { ConnectionRow } from "./connection-row";
import { ModelPicker } from "./model-picker.client";
import { UnreadableKeyAlert } from "./unreadable-key-alert";

export type StoredAiKey = GetAssistantSetupOutput["keys"][number];

type AiKeyRowProps = AssistantSetupProps & {
  stored: StoredAiKey;
  onReplace: () => void;
};

export function AiKeyRow({
  organization,
  setup,
  stored,
  onReplace,
}: AiKeyRowProps) {
  const { provider, isReady, isUsableHere, model } = stored;
  const { name, company, keysUrl } = AI_PROVIDER_FACTS[provider];
  const { canUpdate, canStore } = setup;
  const connection = { kind: "api_key", provider } as const;
  const isInUse = stored.isInUse && isReady;
  const isUsable = isReady && isUsableHere;

  return (
    <ConnectionRow
      icon={<ConnectionIcon connection={connection} />}
      title={name}
      isInUse={isInUse}
      description={<StoredKeyText stored={stored} />}
      actions={
        canUpdate && (
          <>
            {isUsable && !isInUse && (
              <UseConnectionButton
                organizationId={organization.id}
                connection={connection}
              />
            )}
            {canStore && isUsableHere && (
              <Button
                variant="outline"
                size="sm"
                onClick={onReplace}
                aria-label={`Replace the ${name} key`}
              >
                Replace
              </Button>
            )}
            <RemoveConnectionButton
              organization={organization}
              setup={setup}
              connection={connection}
              leaves={
                keysUrl
                  ? `The key stays valid until you revoke it at ${company}.`
                  : "Nothing changes at the address itself."
              }
            />
          </>
        )
      }
    >
      {!isReady && (
        <UnreadableKeyAlert canUpdate={canUpdate} canStore={canStore} />
      )}
      {!isUsableHere && (
        <p className="text-sm text-muted-foreground">
          Used only when Specify runs on your own computer.
        </p>
      )}
      {/* Claude's model is one for the whole instance, set in Admin. */}
      {isUsable && canUpdate && provider !== "anthropic" && (
        <ModelPicker
          organizationId={organization.id}
          connection={connection}
          model={model}
        />
      )}
    </ConnectionRow>
  );
}

type StoredKeyTextProps = {
  stored: StoredAiKey;
};

function StoredKeyText({
  stored: { lastFour, savedAt, baseUrl },
}: StoredKeyTextProps) {
  return (
    <>
      {baseUrl && <span className="break-all">{baseUrl}. </span>}
      {lastFour ? (
        <>
          Ending in <span className="font-mono">{lastFour}</span>.
        </>
      ) : (
        "Without a key."
      )}{" "}
      Added {formatSavedDate(savedAt)}.
    </>
  );
}
