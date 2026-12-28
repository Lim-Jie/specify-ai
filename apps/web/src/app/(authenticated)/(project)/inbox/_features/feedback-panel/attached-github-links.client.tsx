"use client";

import { readGitHubItems } from "@/app/_domains/feedback/_helpers/github-item";
import { GitHubItemName } from "@/app/_domains/feedback/feedback-links/github-item-name";
import { LinkGitHubItemPopover } from "@/app/_domains/feedback/feedback-links/link-github-item-popover.client";
import { useFeedbackLinkMutations } from "@/app/_domains/feedback/feedback-links/use-feedback-link-mutations";
import { Button } from "@workspace/ui/components/button";
import { GithubIcon } from "@workspace/ui/components/icons/github-icon";
import { AttachedLinkRow } from "./attached-link-row.client";

type AttachedGitHubLinksProps = Parameters<typeof readGitHubItems>[0] & {
  feedbackId: string;
};

/** The GitHub items attached to a Feedback, once it has a first one. */
export function AttachedGitHubLinks({
  feedbackId,
  issueLink,
  links,
}: AttachedGitHubLinksProps) {
  const { addLink, deleteLink } = useFeedbackLinkMutations();
  const items = readGitHubItems({ issueLink, links });

  if (items.length === 0) return null;

  return (
    <>
      {items.map(({ linkId, label, url }) =>
        // The mirrored Issue has its own badge above.
        linkId === null ? null : (
          <AttachedLinkRow
            key={linkId}
            icon={<GithubIcon className="size-3.5 shrink-0" />}
            name={<GitHubItemName label={label} />}
            url={url}
            label={label}
            disabled={deleteLink.isPending}
            onRemove={() => deleteLink.mutate({ feedbackId, linkId })}
          />
        ),
      )}
      <LinkGitHubItemPopover
        onLink={(url) => addLink.mutateAsync({ feedbackId, url })}
      >
        <Button variant="outline" size="sm">
          <GithubIcon className="mr-1 size-3.5" />
          Link another
        </Button>
      </LinkGitHubItemPopover>
    </>
  );
}
