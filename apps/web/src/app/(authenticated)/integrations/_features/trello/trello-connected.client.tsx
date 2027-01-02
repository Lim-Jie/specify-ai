"use client";

import { Button } from "@workspace/ui/components/button";
import Link from "next/link";
import { ServiceSummary } from "../../_components/service-summary";
import type { GetTrelloInstallationOutput } from "../../_services/get-trello-installation";
import { DisconnectTrelloButton } from "./disconnect-trello-button.client";
import { TrelloReconnect } from "./trello-reconnect.client";

type TrelloConnectedProps = {
  installation: NonNullable<GetTrelloInstallationOutput>;
};

export function TrelloConnected({ installation }: TrelloConnectedProps) {
  const isHealthy = installation.healthState === "connected";

  return (
    <div className="flex flex-col gap-4">
      <ServiceSummary
        name={<>Authorized as {installation.memberDisplayName}</>}
        description={describeConnection(installation)}
        actions={
          <>
            {isHealthy && (
              <Button variant="outline" size="sm" asChild>
                <Link href="/settings">Open project settings</Link>
              </Button>
            )}
            {installation.canDisconnect && (
              <DisconnectTrelloButton usesApiKey={installation.usesApiKey} />
            )}
          </>
        }
      />

      {isHealthy ? (
        <NextStep linkedProjects={installation.linkedProjects} />
      ) : (
        <TrelloReconnect usesApiKey={installation.usesApiKey} />
      )}

      {!installation.canDisconnect && (
        <p className="text-sm text-muted-foreground">
          Only the organization owner can disconnect Trello.
        </p>
      )}
    </div>
  );
}

function describeConnection({
  usesApiKey,
  installedByName,
  createdAt,
}: TrelloConnectedProps["installation"]) {
  const method = usesApiKey ? "with an API key" : "with an Atlassian account";
  const person = installedByName ? ` by ${installedByName}` : "";
  const date = new Date(createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return `Connected ${method}${person} on ${date}. Specify reaches the boards this Trello member can reach.`;
}

type NextStepProps = {
  linkedProjects: number;
};

function NextStep({ linkedProjects }: NextStepProps) {
  return (
    <p className="max-w-2xl text-sm text-muted-foreground">
      {linkedProjects === 0
        ? "Next, link a project to a Trello board in its settings. Its comments then become cards."
        : `${linkedProjects} ${linkedProjects === 1 ? "project is" : "projects are"} linked to a Trello board. A card moved in Trello changes the comment within about a minute.`}
    </p>
  );
}
