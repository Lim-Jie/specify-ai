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
import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { ServiceSummary } from "../../_components/service-summary";
import type { GetLinearConnectOptionsOutput } from "../../_services/get-linear-connect-options";
import type { GetLinearInstallationOutput } from "../../_services/get-linear-installation";
import { LinearApiKeyForm } from "./linear-api-key-form.client";
import { LINEAR_API_KEYS_URL } from "./linear-api-keys-url";
import { LinearConnectMethods } from "./linear-connect-methods.client";
import { LinearDisconnectButton } from "./linear-disconnect-button.client";

type Installation = NonNullable<GetLinearInstallationOutput>;

type LinearConnectedProps = {
  installation: Installation;
  /** Absent until known: only what helps to connect again waits for it. */
  options: GetLinearConnectOptionsOutput | undefined;
};

export function LinearConnected({
  installation,
  options,
}: LinearConnectedProps) {
  const { connectedWithApiKey, linkedProjects, lacksPermission } = installation;
  const needsReconnect = installation.healthState === "reconnect_required";
  const canReplaceKey =
    connectedWithApiKey && !!options?.canConnect && options.canStoreToken;

  return (
    <div className="flex flex-col gap-4">
      <ServiceSummary
        name={installation.linearOrgName}
        description={describeConnection(installation)}
        actions={
          <>
            {!needsReconnect && (
              <Button
                variant={linkedProjects === 0 ? "default" : "outline"}
                size="sm"
                asChild
              >
                <Link href="/settings">
                  {linkedProjects === 0 ? "Link a team" : "Project settings"}
                </Link>
              </Button>
            )}
            <Button variant="outline" size="sm" asChild>
              <a
                href={
                  connectedWithApiKey
                    ? LINEAR_API_KEYS_URL
                    : `https://linear.app/${installation.linearOrgUrlKey}/settings/api/applications`
                }
                target="_blank"
                rel="noopener noreferrer"
              >
                Manage on Linear
                <ExternalLink aria-hidden />
              </a>
            </Button>
            <LinearDisconnectButton connectedWithApiKey={connectedWithApiKey} />
          </>
        }
      />

      {needsReconnect && (
        <>
          <Alert variant="destructive">
            <AlertTitle>Reconnection required</AlertTitle>
            <AlertDescription>
              {connectedWithApiKey
                ? "Linear no longer accepts the API key: it was deleted, or its owner lost access to the workspace. Paste a new one to resume. Your linked projects are kept, and statuses changed in the meantime are sent. Comments that arrived in the meantime are not: send each one with Create Linear issue."
                : "Linear refused to renew the authorization, likely because access was revoked or it went unused for 30 days. Reconnect to resume syncing. Your linked projects are kept."}
            </AlertDescription>
          </Alert>
          {options && (
            <LinearConnectMethods options={options} submitLabel="Reconnect" />
          )}
        </>
      )}

      {!needsReconnect && lacksPermission && (
        <Alert variant="destructive">
          <AlertTitle>The API key lacks a permission</AlertTitle>
          <AlertDescription>
            Linear refused to create or update an issue with it. Replace it with
            a key that has the permission Create and update issues.
          </AlertDescription>
        </Alert>
      )}

      {!needsReconnect && connectedWithApiKey && (
        <p className="max-w-2xl text-sm text-muted-foreground">
          Issues appear in Linear under the name of {installation.keyOwnerName}.
          Changes made there arrive here within about a minute.
        </p>
      )}

      {!needsReconnect && (
        <p className="max-w-2xl text-sm text-muted-foreground">
          {describeLinkedProjects(linkedProjects)}
        </p>
      )}

      {!needsReconnect && canReplaceKey && (
        <Collapsible
          // Open when replacing the key is what the alert above asks for.
          defaultOpen={lacksPermission}
          className="flex flex-col gap-4"
        >
          <CollapsibleTrigger asChild>
            <Button variant="outline" size="sm" className="self-start">
              Replace the API key
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <LinearApiKeyForm submitLabel="Replace key" />
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
}

function describeConnection({
  installedByName,
  createdAt,
  connectedWithApiKey,
}: Installation) {
  const by = installedByName ? ` by ${installedByName}` : "";
  const on = new Date(createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const how = connectedWithApiKey
    ? "with an API key"
    : "through Linear's authorization";
  return `Connected${by} on ${on}, ${how}.`;
}

function describeLinkedProjects(count: number) {
  if (count === 0) {
    return "Next, link a Linear team in the settings of a project. Its new comments then become issues.";
  }
  return count === 1
    ? "1 project is linked to a Linear team."
    : `${count} projects are linked to a Linear team.`;
}
