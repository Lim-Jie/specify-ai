"use client";

import type { ListFeedbackOutput } from "../../_services/list-feedback";
import { AttachedGitHubLinks } from "./attached-github-links.client";
import { GitHubIssueBadge } from "./github-issue-badge.client";
import { JiraIssueBadge } from "./jira-issue-badge.client";
import { LinearIssueBadge } from "./linear-issue-badge.client";
import { TrelloCardBadge } from "./trello-card-badge.client";

type FeedbackItem = ListFeedbackOutput[number];

type TrackersSectionProps = {
  feedbackId: string;
  projectId: string;
  hasGitHubLink: boolean;
  hasLinearLink: boolean;
  hasJiraLink: boolean;
  hasTrelloLink: boolean;
  githubIssueLink: FeedbackItem["issueLink"];
  linearIssueLink: FeedbackItem["linearIssueLink"];
  jiraIssueLink: FeedbackItem["jiraIssueLink"];
  trelloIssueLink: FeedbackItem["trelloIssueLink"];
  links: FeedbackItem["links"];
};

export function TrackersSection({
  feedbackId,
  projectId,
  hasGitHubLink,
  hasLinearLink,
  hasJiraLink,
  hasTrelloLink,
  githubIssueLink,
  linearIssueLink,
  jiraIssueLink,
  trelloIssueLink,
  links,
}: TrackersSectionProps) {
  const showGitHub =
    hasGitHubLink || githubIssueLink !== null || links.length > 0;
  const showLinear = hasLinearLink || linearIssueLink !== null;
  const showJira = hasJiraLink || jiraIssueLink !== null;
  const showTrello = hasTrelloLink || trelloIssueLink !== null;

  if (!showGitHub && !showLinear && !showJira && !showTrello) return null;

  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-xs font-medium text-muted-foreground uppercase">
        Trackers
      </h4>
      <div className="flex flex-col items-start gap-2 *:max-w-full">
        {showGitHub && (
          <GitHubIssueBadge
            issueLink={githubIssueLink}
            feedbackId={feedbackId}
            hasGitHubLink={hasGitHubLink}
            projectId={projectId}
          />
        )}
        <AttachedGitHubLinks
          feedbackId={feedbackId}
          issueLink={githubIssueLink}
          links={links}
        />
        {showLinear && (
          <LinearIssueBadge
            issueLink={linearIssueLink}
            feedbackId={feedbackId}
            hasLinearLink={hasLinearLink}
            projectId={projectId}
          />
        )}
        {showJira && (
          <JiraIssueBadge
            issueLink={jiraIssueLink}
            feedbackId={feedbackId}
            hasJiraLink={hasJiraLink}
            projectId={projectId}
          />
        )}
        {showTrello && (
          <TrelloCardBadge
            issueLink={trelloIssueLink}
            feedbackId={feedbackId}
            hasTrelloLink={hasTrelloLink}
            projectId={projectId}
          />
        )}
      </div>
    </div>
  );
}
