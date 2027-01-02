"use client";

import {
  describeSlackError,
  readSlackErrorCode,
} from "@/app/_domains/integration/_helpers/slack/describe-slack-error";
import { usePlanGate } from "@/app/_domains/subscription";
import { useActiveOrganization } from "@/lib/auth";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Skeleton } from "@workspace/ui/components/skeleton";
import type { GetProjectSlackLinkOutput } from "../../_services/get-project-slack-link";
import { ServiceNotice } from "../../_components/service-notice";
import { ChannelPicker } from "./link-channel/channel-picker.client";
import { SendTestMessage } from "./send-test-message/send-test-message.client";
import { SlackEnabledSwitch } from "./update-link/slack-enabled-switch.client";

type SlackSectionProps = {
  projectId: string;
};

export function SlackSection({ projectId }: SlackSectionProps) {
  const { data: activeOrg } = useActiveOrganization();
  const { canAccess } = usePlanGate();

  if (!canAccess("slackIntegration")) {
    return (
      <ServiceNotice href="/account/billing" action="Upgrade your plan">
        Slack integration is available on paid plans.
      </ServiceNotice>
    );
  }

  return <SlackSectionInner orgId={activeOrg?.id} projectId={projectId} />;
}

type SlackSectionInnerProps = {
  orgId: string | undefined;
  projectId: string;
};

function SlackSectionInner({ orgId, projectId }: SlackSectionInnerProps) {
  const trpc = useTRPC();

  const installationQuery = useQuery(
    trpc.authenticated.integrations.slack.getInstallation.queryOptions(
      undefined,
      { enabled: !!orgId },
    ),
  );

  return matchQueryStatus(installationQuery, {
    Loading: <Skeleton className="h-8.5 w-full" />,
    Errored: (
      <Alert variant="destructive">
        <AlertDescription>
          Failed to load Slack integration. Try refreshing the page.
        </AlertDescription>
      </Alert>
    ),
    Empty: (
      <ServiceNotice href="/integrations" action="Go to integrations">
        Not connected
      </ServiceNotice>
    ),
    Success: ({ data: installation }) =>
      // A token Slack refused lists no channel and sends no message.
      installation.needsReconnect ? (
        <ServiceNotice href="/integrations" action="Go to integrations">
          Slack has to be reconnected before messages can be sent. The channel
          of this project is kept.
        </ServiceNotice>
      ) : (
        <ProjectChannel projectId={projectId} />
      ),
  });
}

type ProjectChannelProps = {
  projectId: string;
};

function ProjectChannel({ projectId }: ProjectChannelProps) {
  const trpc = useTRPC();

  const linkQuery = useQuery(
    trpc.authenticated.projects.slack.getLink.queryOptions({ projectId }),
  );

  const failure = (
    <Alert variant="destructive">
      <AlertDescription>
        Failed to load Slack channel link. Try refreshing the page.
      </AlertDescription>
    </Alert>
  );

  return matchQueryStatus(linkQuery, {
    Loading: <Skeleton className="h-32 w-full" />,
    Errored: failure,
    Success: ({ data: link }) => (
      <div className="flex flex-col gap-6">
        {link && !link.linkHealthy && <SlackChannelFailure link={link} />}
        <ChannelPicker projectId={projectId} link={link ?? null} />
        {link && (
          <>
            <SlackEnabledSwitch projectId={projectId} checked={link.enabled} />
            <SendTestMessage
              // What the last test said is about the channel it went to.
              key={link.channelId}
              projectId={projectId}
            />
          </>
        )}
      </div>
    ),
  });
}

type SlackChannelFailureProps = {
  link: NonNullable<GetProjectSlackLinkOutput>;
};

function SlackChannelFailure({ link }: SlackChannelFailureProps) {
  return (
    <Alert variant="destructive">
      <AlertTitle>Messages do not reach #{link.channelName}</AlertTitle>
      <AlertDescription>
        {link.healthIssue && (
          <p>{describeSlackError(readSlackErrorCode(link.healthIssue))}</p>
        )}
        <p>
          Announcements start again once you choose another channel, or once a
          test message arrives.
        </p>
      </AlertDescription>
    </Alert>
  );
}
