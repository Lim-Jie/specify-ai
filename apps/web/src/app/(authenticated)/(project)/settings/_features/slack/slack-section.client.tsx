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
import { Button } from "@workspace/ui/components/button";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { AlertTriangle } from "lucide-react";
import type { GetProjectSlackLinkOutput } from "../../_services/get-project-slack-link";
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
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">
          Slack integration is available on paid plans.
        </p>
        <Button className="w-fit" asChild>
          <a href="/account/billing">Upgrade your plan</a>
        </Button>
      </div>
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
    Loading: <Skeleton className="h-16 w-full" />,
    Errored: (
      <Alert variant="destructive">
        <AlertDescription>
          Failed to load Slack integration. Try refreshing the page.
        </AlertDescription>
      </Alert>
    ),
    Empty: (
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">
          Connect Slack in organization settings to pick a channel.
        </p>
        <Button variant="link" className="w-fit px-0" asChild>
          <a href="/integrations">Go to integrations</a>
        </Button>
      </div>
    ),
    Success: ({ data: installation }) =>
      // A token Slack refused lists no channel and sends no message.
      installation.needsReconnect ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">
            Slack has to be reconnected before messages can be sent. The channel
            of this project is kept.
          </p>
          <Button variant="link" className="w-fit px-0" asChild>
            <a href="/integrations">Go to integrations</a>
          </Button>
        </div>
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
      <AlertTriangle />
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
