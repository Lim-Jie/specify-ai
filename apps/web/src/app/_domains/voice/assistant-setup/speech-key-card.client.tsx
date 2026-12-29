"use client";

import { Button } from "@workspace/ui/components/button";
import { Mic } from "lucide-react";
import { useState } from "react";
import { SPEECH_PROVIDER_FACTS } from "../_helpers/ai-providers";
import { describeSpeechState } from "../_helpers/describe-assistant-setup";
import { formatSavedDate } from "../_helpers/format-saved-date";
import { SONIOX_REGIONS } from "../_helpers/soniox-regions";
import type { GetAssistantSetupOutput } from "../_services/get-assistant-setup";
import {
  type AssistantSetupProps,
  AssistantSetupLoader,
} from "./assistant-setup-loader.client";
import { ConnectionRow } from "./connection-row";
import { KeyStorageOffAlert } from "./key-storage-off-alert";
import { ManagersOnlyNote } from "./managers-only-note";
import { RemoveSpeechKeyButton } from "./remove-speech-key-button.client";
import { SpeechKeyForm } from "./speech-key-form.client";
import { UnreadableKeyAlert } from "./unreadable-key-alert";

type StoredSpeechKey = NonNullable<GetAssistantSetupOutput["speech"]["key"]>;

/** What the assistant listens with. */
export function SpeechKeyCard() {
  return (
    <AssistantSetupLoader rows={1}>
      {(props) => <SpeechKey {...props} />}
    </AssistantSetupLoader>
  );
}

function SpeechKey({ organization, setup }: AssistantSetupProps) {
  const { speech, canUpdate, canStore } = setup;
  const [isEditing, setIsEditing] = useState(false);
  const stored = speech.key;
  // Without it nobody can talk, so nobody has to look for the form.
  const isMissing = !stored && speech.server === null;
  const isFormOpen = isEditing || isMissing;

  return (
    <div className="flex flex-col gap-6">
      {stored && (
        <StoredKeyRow
          organization={organization}
          setup={setup}
          stored={stored}
          onReplace={() => setIsEditing(true)}
        />
      )}
      {!stored && speech.server !== null && (
        <p className="text-sm text-muted-foreground">
          {describeSpeechState(speech)}
        </p>
      )}
      {canUpdate && !canStore && <KeyStorageOffAlert />}
      {canUpdate && canStore && isFormOpen && (
        <SpeechKeyForm
          organizationId={organization.id}
          replaces={stored}
          onSaved={() => setIsEditing(false)}
          onCancel={isMissing ? null : () => setIsEditing(false)}
        />
      )}
      {canUpdate && canStore && !isFormOpen && !stored && (
        <Button
          variant="outline"
          size="sm"
          className="w-fit"
          onClick={() => setIsEditing(true)}
        >
          Use your own key
        </Button>
      )}
      {!canUpdate && isMissing && (
        <p className="text-sm text-muted-foreground">
          No key yet. An owner or admin can add one.
        </p>
      )}
      {!canUpdate && !isMissing && <ManagersOnlyNote />}
    </div>
  );
}

type StoredKeyRowProps = AssistantSetupProps & {
  stored: StoredSpeechKey;
  onReplace: () => void;
};

function StoredKeyRow({
  organization,
  setup,
  stored: { provider, region, lastFour, savedAt, isReady },
  onReplace,
}: StoredKeyRowProps) {
  const { canUpdate, canStore } = setup;

  return (
    <ConnectionRow
      icon={<Mic />}
      title={SPEECH_PROVIDER_FACTS[provider].name}
      isInUse={isReady}
      description={
        <>
          Ending in <span className="font-mono">{lastFour}</span>. Added{" "}
          {formatSavedDate(savedAt)}.
          {region && ` Region: ${SONIOX_REGIONS[region].name}.`}
        </>
      }
      actions={
        canUpdate && (
          <>
            {canStore && (
              <Button
                variant="outline"
                size="sm"
                onClick={onReplace}
                aria-label="Replace the speech-to-text key"
              >
                Replace
              </Button>
            )}
            <RemoveSpeechKeyButton
              organization={organization}
              provider={provider}
              server={setup.speech.server}
            />
          </>
        )
      }
    >
      {!isReady && (
        <UnreadableKeyAlert canUpdate={canUpdate} canStore={canStore} />
      )}
    </ConnectionRow>
  );
}
