"use client";

import {
  SettingsActionRow,
  SettingsCard,
  SettingsRow,
  SettingsSection,
} from "@/app/(authenticated)/_components/settings-section";
import { GithubIcon } from "@workspace/ui/components/icons/github-icon";
import { JiraIcon } from "@workspace/ui/components/icons/jira-icon";
import { LinearIcon } from "@workspace/ui/components/icons/linear-icon";
import { SlackIcon } from "@workspace/ui/components/icons/slack-icon";
import { TrelloIcon } from "@workspace/ui/components/icons/trello-icon";
import Link from "next/link";
import { DeleteProjectButton } from "./delete/delete-project-button.client";
import { GitHubSection } from "./github/github-section.client";
import { InstallSection } from "./install/install-section.client";
import { JiraSection } from "./jira/jira-section.client";
import { LinearSection } from "./linear/linear-section.client";
import { SlackSection } from "./slack/slack-section.client";
import { TrelloSection } from "./trello/trello-section.client";
import { UpdateProjectForm } from "./update/update-project-form.client";

type ProjectSettingsTabProps = {
  projectId: string;
};

export function ProjectSettingsTab({ projectId }: ProjectSettingsTabProps) {
  return (
    <div className="flex flex-col gap-12">
      <SettingsSection title="Project information">
        <UpdateProjectForm projectId={projectId} />
      </SettingsSection>

      <SettingsSection
        title="Install"
        description={
          <>
            One import adds the comment widget and the voice assistant to the
            site. See every step in{" "}
            <Link
              href="/settings/developers"
              className="text-foreground underline underline-offset-4"
            >
              Developer docs
            </Link>
            .
          </>
        }
      >
        <InstallSection projectId={projectId} />
      </SettingsSection>

      <SettingsSection
        title="Integrations"
        description="Where new feedback of this project goes on to."
      >
        <SettingsCard>
          <SettingsRow
            label={<ServiceName icon={<GithubIcon />}>GitHub</ServiceName>}
            description="Feedback becomes issues in a repository."
          >
            <GitHubSection projectId={projectId} />
          </SettingsRow>
          <SettingsRow
            label={
              <ServiceName icon={<LinearIcon colored />}>Linear</ServiceName>
            }
            description="Feedback is mirrored as issues of a team."
          >
            <LinearSection projectId={projectId} />
          </SettingsRow>
          <SettingsRow
            label={<ServiceName icon={<JiraIcon colored />}>Jira</ServiceName>}
            description="Feedback is mirrored as issues of a Jira project."
          >
            <JiraSection projectId={projectId} />
          </SettingsRow>
          <SettingsRow
            label={
              <ServiceName icon={<TrelloIcon colored />}>Trello</ServiceName>
            }
            description="Feedback is mirrored as cards on a board."
          >
            <TrelloSection projectId={projectId} />
          </SettingsRow>
          <SettingsRow
            label={
              <ServiceName icon={<SlackIcon colored />}>Slack</ServiceName>
            }
            description="A channel gets a message when new feedback arrives."
          >
            <SlackSection projectId={projectId} />
          </SettingsRow>
        </SettingsCard>
      </SettingsSection>

      <SettingsSection title="Danger zone">
        <SettingsCard>
          <SettingsActionRow
            action={<DeleteProjectButton projectId={projectId} />}
          >
            Deletes the project with all of its reviewers, feedback and files.
            This cannot be undone.
          </SettingsActionRow>
        </SettingsCard>
      </SettingsSection>
    </div>
  );
}

type ServiceNameProps = {
  icon: React.ReactNode;
  children: string;
};

function ServiceName({ icon, children }: ServiceNameProps) {
  return (
    <h3 className="flex items-center gap-2.5 [&>svg]:size-5 [&>svg]:shrink-0">
      {icon}
      {children}
    </h3>
  );
}
