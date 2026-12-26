"use client";

import { Button } from "@workspace/ui/components/button";
import { GithubIcon } from "@workspace/ui/components/icons/github-icon";
import { JiraIcon } from "@workspace/ui/components/icons/jira-icon";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover";
import { readGitHubItems } from "../_helpers/github-item";
import { GitHubItemName } from "./github-item-name";
import { LinkGitHubItemPopover } from "./link-github-item-popover.client";
import { useFeedbackLinkMutations } from "./use-feedback-link-mutations";

type FeedbackLinkIconsProps = {
  feedback: Parameters<typeof readGitHubItems>[0] & {
    id: string;
    ticketId: string;
    jiraIssueLink: { issueKey: string; issueUrl: string } | null;
  };
};

const NEW_TAB = { target: "_blank", rel: "noopener noreferrer" };

/** Where else a Feedback lives: one icon per tool, always shown. */
export function FeedbackLinkIcons({ feedback }: FeedbackLinkIconsProps) {
  return (
    <span className="inline-flex items-center gap-1">
      <GitHubIcon feedback={feedback} />
      <JiraIssueIcon feedback={feedback} />
    </span>
  );
}

/** Opens the one item, lists several, or asks for the first. */
function GitHubIcon({ feedback }: FeedbackLinkIconsProps) {
  const { addLink } = useFeedbackLinkMutations();
  const items = readGitHubItems(feedback);
  const [firstItem] = items;

  if (!firstItem) {
    const label = `Link ${feedback.ticketId} to GitHub`;
    return (
      <LinkGitHubItemPopover
        onLink={(url) => addLink.mutateAsync({ feedbackId: feedback.id, url })}
      >
        <IconButton aria-label={label} title={label}>
          <GithubIcon className="size-3.5" />
        </IconButton>
      </LinkGitHubItemPopover>
    );
  }

  if (items.length === 1) {
    const label = `Open GitHub ${firstItem.kind} ${firstItem.label}`;
    return (
      <IconButton asChild>
        <a
          href={firstItem.url}
          {...NEW_TAB}
          aria-label={label}
          title={label}
          // The popover that added it is gone with its button, and the
          // keyboard's place with it.
          ref={addLink.isSuccess ? focusLink : undefined}
        >
          <GithubIcon className="size-3.5" />
        </a>
      </IconButton>
    );
  }

  const label = `${items.length} GitHub links of ${feedback.ticketId}`;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <IconButton aria-label={label} title={label}>
          <GithubIcon className="size-3.5" />
        </IconButton>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-auto max-w-(--radix-popover-content-available-width) p-1"
        aria-label={label}
      >
        <ul>
          {items.map((item) => (
            <li key={item.key}>
              <a
                href={item.url}
                {...NEW_TAB}
                className="flex items-baseline justify-between gap-6 rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent focus-visible:bg-accent"
              >
                <GitHubItemName label={item.label} />
                <span className="shrink-0 text-xs text-muted-foreground first-letter:uppercase">
                  {item.kind}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function JiraIssueIcon({ feedback }: FeedbackLinkIconsProps) {
  const { jiraIssueLink } = feedback;

  if (jiraIssueLink) {
    const label = `Open Jira issue ${jiraIssueLink.issueKey}`;
    return (
      <IconButton asChild>
        <a
          href={jiraIssueLink.issueUrl}
          {...NEW_TAB}
          aria-label={label}
          title={label}
        >
          <JiraIcon className="size-3.5" />
        </a>
      </IconButton>
    );
  }

  const label = `${feedback.ticketId} is not linked to Jira yet`;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <IconButton aria-label={label} title={label}>
          <JiraIcon className="size-3.5" />
        </IconButton>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-auto px-3 py-2 text-sm"
        aria-label="Jira"
      >
        Not linked to a Jira issue yet.
      </PopoverContent>
    </Popover>
  );
}

function focusLink(link: HTMLAnchorElement | null) {
  link?.focus();
}

type IconButtonProps = Omit<React.ComponentProps<typeof Button>, "variant">;

function IconButton({ ...props }: IconButtonProps) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className="size-5 rounded-full text-muted-foreground"
      {...props}
    />
  );
}
