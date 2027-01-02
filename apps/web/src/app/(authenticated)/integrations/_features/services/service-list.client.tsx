"use client";

import { SettingsCard } from "@/app/(authenticated)/_components/settings-section";
import { useActiveOrganization } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { useQuery } from "@tanstack/react-query";
import { GithubIcon } from "@workspace/ui/components/icons/github-icon";
import { JiraIcon } from "@workspace/ui/components/icons/jira-icon";
import { LinearIcon } from "@workspace/ui/components/icons/linear-icon";
import { SlackIcon } from "@workspace/ui/components/icons/slack-icon";
import { TrelloIcon } from "@workspace/ui/components/icons/trello-icon";
import type { ServiceName } from "../../_helpers/find-returned-service";
import { describeServiceConnection } from "../../_helpers/service-connection";
import { GitHubIntegrationSection } from "../github/github-integration-section.client";
import { JiraIntegrationSection } from "../jira/jira-integration-section.client";
import { LinearIntegrationSection } from "../linear/linear-integration-section.client";
import { SlackIntegrationSection } from "../slack/slack-integration-section.client";
import { TrelloIntegrationSection } from "../trello/trello-integration-section.client";
import { ServiceRow } from "./service-row.client";

type ServiceListProps = {
  /** The service whose own page the person comes back from. */
  returnedFrom: ServiceName | null;
  /** How the trip to GitHub ended. */
  githubOutcome?: string;
  /** Whether the person declined on the consent screen of Trello. */
  isTrelloCancelled: boolean;
};

/**
 * The services that feedback can go on to, each a row with its state. Their
 * settings are long, and most Organizations use one or two of them.
 */
export function ServiceList({
  returnedFrom,
  githubOutcome,
  isTrelloCancelled,
}: ServiceListProps) {
  const services = useServiceConnections();
  const row = (id: ServiceName) => ({
    id,
    isReturnedTo: returnedFrom === id,
    ...services[id],
  });

  return (
    <SettingsCard>
      <ServiceRow
        {...row("github")}
        icon={<GithubIcon />}
        name="GitHub"
        description="Creates issues from feedback."
      >
        <GitHubIntegrationSection outcome={githubOutcome} />
      </ServiceRow>
      <ServiceRow
        {...row("linear")}
        icon={<LinearIcon colored />}
        name="Linear"
        description="Mirrors feedback into Linear as issues."
      >
        <LinearIntegrationSection />
      </ServiceRow>
      <ServiceRow
        {...row("jira")}
        icon={<JiraIcon colored />}
        name="Jira"
        description="Mirrors feedback into Jira as issues."
      >
        <JiraIntegrationSection />
      </ServiceRow>
      <ServiceRow
        {...row("trello")}
        icon={<TrelloIcon colored />}
        name="Trello"
        description="Mirrors feedback into Trello as cards."
      >
        <TrelloIntegrationSection consentCancelled={isTrelloCancelled} />
      </ServiceRow>
      <ServiceRow
        {...row("slack")}
        icon={<SlackIcon colored />}
        name="Slack"
        description="Sends a message when new feedback arrives."
      >
        <SlackIntegrationSection />
      </ServiceRow>
    </SettingsCard>
  );
}

/** Asks what the sections ask as well, so each is only asked once. */
function useServiceConnections() {
  const trpc = useTRPC().authenticated.integrations;
  const { data: organization } = useActiveOrganization();
  const options = {
    enabled: Boolean(organization?.id),
    select: describeServiceConnection,
  };

  const github = useQuery(
    trpc.github.getInstallation.queryOptions(undefined, options),
  );
  const linear = useQuery(
    trpc.linear.getInstallation.queryOptions(undefined, options),
  );
  const jira = useQuery(
    trpc.jira.getInstallation.queryOptions(undefined, options),
  );
  const trello = useQuery(
    trpc.trello.getInstallation.queryOptions(undefined, options),
  );
  const slack = useQuery(
    trpc.slack.getInstallation.queryOptions(undefined, options),
  );

  return {
    github: readConnection(github),
    linear: readConnection(linear),
    jira: readConnection(jira),
    trello: readConnection(trello),
    slack: readConnection(slack),
  };
}

type ConnectionQuery = {
  data?: ReturnType<typeof describeServiceConnection>;
  isPending: boolean;
};

function readConnection({ data, isPending }: ConnectionQuery) {
  // Still pending before the active Organization is known, too.
  return { connection: data ?? null, isLoading: isPending };
}
