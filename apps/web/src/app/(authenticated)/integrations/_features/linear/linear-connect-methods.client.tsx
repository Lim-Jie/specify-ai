"use client";

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Button } from "@workspace/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@workspace/ui/components/collapsible";
import { LinearIcon } from "@workspace/ui/components/icons/linear-icon";
import type { GetLinearConnectOptionsOutput } from "../../_services/get-linear-connect-options";
import { LinearApiKeyForm } from "./linear-api-key-form.client";

type LinearConnectMethodsProps = {
  options: GetLinearConnectOptionsOutput;
  submitLabel: string;
};

/** The ways this server can connect Linear: its own app when it has one, and an API key. */
export function LinearConnectMethods({
  options: { canConnect, canStoreToken, hasOAuth },
  submitLabel,
}: LinearConnectMethodsProps) {
  if (!canConnect) {
    return (
      <p className="text-sm text-muted-foreground">
        An owner or admin of this organization can connect Linear.
      </p>
    );
  }

  if (!canStoreToken) {
    return (
      <Alert>
        <AlertTitle>This server cannot store a Linear key yet</AlertTitle>
        <AlertDescription>
          Set LINEAR_TOKEN_ENCRYPTION_KEY or VOICE_TOKEN_ENCRYPTION_KEY in the
          environment of this server, then restart it.
        </AlertDescription>
      </Alert>
    );
  }

  if (!hasOAuth) return <LinearApiKeyForm submitLabel={submitLabel} />;

  return (
    <div className="flex flex-col gap-4">
      <Button asChild>
        <a href="/api/linear/install">
          <LinearIcon aria-hidden className="size-4" />
          {submitLabel}
        </a>
      </Button>
      <Collapsible className="flex flex-col gap-4">
        <CollapsibleTrigger asChild>
          <Button variant="ghost" size="sm" className="self-start">
            Use an API key instead
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <LinearApiKeyForm submitLabel={`${submitLabel} with a key`} />
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
