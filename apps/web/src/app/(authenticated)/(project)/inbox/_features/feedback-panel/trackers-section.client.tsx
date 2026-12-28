"use client";

import type { ListFeedbackOutput } from "../../_services/list-feedback";
import { AttachedGitHubLinks } from "./attached-github-links.client";
import { AttachedJiraLinks } from "./attached-jira-links.client";
import { GitHubIssueBadge } from "./github-issue-badge.client";
import { JiraIssueBadge } from "./jira-issue-badge.client";
import { LinearIssueBadge } from "./linear-issue-badge.client";
import { TrelloCardBadge } from "./trello-card-badge.client";
import { useTrackerLinks } from "./use-tracker-links";

type TrackersSectionProps = {
  feedback: ListFeedbackOutput[number];
  projectId: string;
};

/** The issues of a Feedback, and a button for each tracker it can go to. */
export function TrackersSection({ feedback, projectId }: TrackersSectionProps) {
  const { hasGitHubLink, hasLinearLink, hasJiraLink, hasTrelloLink } =
    useTrackerLinks(projectId);
  const {
    id: feedbackId,
    issueLink,
    linearIssueLink,
    jiraIssueLink,
    trelloIssueLink,
    links,
  } = feedback;

  const showGitHub = hasGitHubLink || issueLink !== null;
  const showLinear = hasLinearLink || linearIssueLink !== null;
  const showJira = hasJiraLink || jiraIssueLink !== null;
  const showTrello = hasTrelloLink || trelloIssueLink !== null;

  const showsTracker = showGitHub || showLinear || showJira || showTrello;
  if (!showsTracker && links.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-xs font-medium text-muted-foreground uppercase">
        Trackers
      </h4>
      <div className="flex flex-col items-start gap-2 *:max-w-full lg:items-stretch">
        {showGitHub && (
          <GitHubIssueBadge
            issueLink={issueLink}
            feedbackId={feedbackId}
            hasGitHubLink={hasGitHubLink}
            projectId={projectId}
          />
        )}
        <AttachedGitHubLinks
          feedbackId={feedbackId}
          issueLink={issueLink}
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
        <AttachedJiraLinks
          feedbackId={feedbackId}
          jiraIssueLink={jiraIssueLink}
          links={links}
        />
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
