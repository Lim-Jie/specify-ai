"use client";

import { Button } from "@workspace/ui/components/button";
import { ItemGroup } from "@workspace/ui/components/item";
import { Plus } from "lucide-react";
import { useState } from "react";
import { AiKeyForm } from "./ai-key-form.client";
import { AiKeyRow, type StoredAiKey } from "./ai-key-row.client";
import {
  type AssistantSetupProps,
  AssistantSetupLoader,
} from "./assistant-setup-loader.client";
import { KeyStorageOffAlert } from "./key-storage-off-alert";
import { ManagersOnlyNote } from "./managers-only-note";

/** The Organization's keys for AI providers, one for each. */
export function AiKeysCard() {
  return (
    <AssistantSetupLoader rows={1}>
      {(props) => <AiKeys {...props} />}
    </AssistantSetupLoader>
  );
}

function AiKeys({ organization, setup }: AssistantSetupProps) {
  const { keys, canUpdate, canStore, subscriptions, isAiReady } = setup;
  // Of the provider whose key is replaced, or a new one.
  const [editing, setEditing] = useState<
    StoredAiKey["provider"] | "new" | null
  >(null);
  const close = () => setEditing(null);
  const replaced = keys.find(({ provider }) => provider === editing) ?? null;
  // On a server a key is the only way, so nobody has to look for the form.
  const isOnlyWay = keys.length === 0 && !subscriptions && !isAiReady;
  const isFormOpen = editing !== null || isOnlyWay;

  if (!canUpdate && keys.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No key yet. An owner or admin can add one.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {keys.length > 0 && (
        <ItemGroup className="gap-6">
          {keys.map((stored) => (
            <AiKeyRow
              key={stored.provider}
              organization={organization}
              setup={setup}
              stored={stored}
              onReplace={() => setEditing(stored.provider)}
            />
          ))}
        </ItemGroup>
      )}
      {canUpdate && !canStore && <KeyStorageOffAlert />}
      {canUpdate && canStore && isFormOpen && (
        <AiKeyForm
          // Another key starts with empty fields.
          key={editing ?? "new"}
          organizationId={organization.id}
          replaces={replaced}
          isLocal={subscriptions !== null}
          onSaved={close}
          onCancel={isOnlyWay ? null : close}
        />
      )}
      {canUpdate && canStore && !isFormOpen && (
        <AddKeyButton
          isFirst={keys.length === 0}
          onClick={() => setEditing("new")}
        />
      )}
      {!canUpdate && <ManagersOnlyNote />}
    </div>
  );
}

type AddKeyButtonProps = {
  isFirst: boolean;
  onClick: () => void;
};

function AddKeyButton({ isFirst, onClick }: AddKeyButtonProps) {
  return (
    <div className="flex flex-col items-start gap-3">
      {isFirst && (
        <p className="text-sm text-muted-foreground">
          Paste a key of Anthropic, OpenAI, Google, xAI, Mistral, DeepSeek or
          another provider. You can keep one for each, and change which one is
          in use at any time.
        </p>
      )}
      <Button variant="outline" size="sm" onClick={onClick}>
        <Plus />
        {isFirst ? "Add API key" : "Add another key"}
      </Button>
    </div>
  );
}
