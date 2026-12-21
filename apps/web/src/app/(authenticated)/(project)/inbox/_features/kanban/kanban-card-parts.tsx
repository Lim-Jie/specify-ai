import { FeedbackChip } from "@/app/_domains/feedback/_components/feedback-chip";
import { resolveS3Url } from "@/utils/url/resolve-s3-url";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@workspace/ui/components/avatar";
import { GithubIcon } from "@workspace/ui/components/icons/github-icon";
import { JiraIcon } from "@workspace/ui/components/icons/jira-icon";
import { TrelloIcon } from "@workspace/ui/components/icons/trello-icon";
import { LinearIcon } from "@workspace/ui/components/icons/linear-icon";
import { Clock } from "lucide-react";
import type { ListFeedbackOutput } from "../../_services/list-feedback";

type FeedbackItem = ListFeedbackOutput[number];

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.charAt(0) ?? "";
  const last = parts.length > 1 ? (parts.at(-1)?.charAt(0) ?? "") : "";
  return (first + last).toUpperCase() || "?";
}

type AssigneeAvatarProps = {
  assignee: NonNullable<FeedbackItem["assignee"]>;
};

export function AssigneeAvatar({ assignee }: AssigneeAvatarProps) {
  return (
    <Avatar className="size-5" title={assignee.name}>
      <AvatarImage
        src={assignee.image ? resolveS3Url(assignee.image) : undefined}
        className="object-cover"
      />
      {/* No colour of its own: on the board, colour tells the users apart. */}
      <AvatarFallback className="text-[9px] font-semibold">
        {getInitials(assignee.name)}
      </AvatarFallback>
    </Avatar>
  );
}

type TrackerChipsProps = {
  feedback: FeedbackItem;
};

export function TrackerChips({ feedback }: TrackerChipsProps) {
  const chips = [
    feedback.issueLink && {
      key: "github",
      icon: GithubIcon,
      label: `#${feedback.issueLink.issueNumber}`,
    },
    feedback.linearIssueLink && {
      key: "linear",
      icon: LinearIcon,
      label: feedback.linearIssueLink.issueIdentifier,
    },
    feedback.jiraIssueLink && {
      key: "jira",
      icon: JiraIcon,
      label: feedback.jiraIssueLink.issueKey,
    },
    feedback.trelloIssueLink && {
      key: "trello",
      icon: TrelloIcon,
      label: "Card",
    },
  ].filter((chip) => !!chip);

  return chips.map(({ key, icon: Icon, label }) => (
    <FeedbackChip key={key}>
      <Icon />
      {label}
    </FeedbackChip>
  ));
}

type WaitingChipProps = {
  days: number;
};

export function WaitingChip({ days }: WaitingChipProps) {
  return (
    <FeedbackChip className="border-transparent bg-amber-500/15 text-amber-700 dark:text-amber-300">
      <Clock />
      Waiting {days} days
    </FeedbackChip>
  );
}
