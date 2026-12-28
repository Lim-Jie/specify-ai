"use client";

import { readGitHubItems } from "@/app/_domains/feedback/_helpers/github-item";
import { GitHubItemName } from "@/app/_domains/feedback/feedback-links/github-item-name";
import { LinkGitHubItemPopover } from "@/app/_domains/feedback/feedback-links/link-github-item-popover.client";
import { useFeedbackLinkMutations } from "@/app/_domains/feedback/feedback-links/use-feedback-link-mutations";
import { Button } from "@workspace/ui/components/button";
import { GithubIcon } from "@workspace/ui/components/icons/github-icon";
import { X } from "lucide-react";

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
          <div key={linkId} className="flex items-center justify-between gap-1">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <GithubIcon className="size-3.5 shrink-0" />
              <GitHubItemName label={label} />
            </a>
            <Button
              variant="ghost"
              size="icon"
              className="size-6 shrink-0 text-muted-foreground"
              aria-label={`Remove the link to ${label}`}
              disabled={deleteLink.isPending}
              onClick={() => deleteLink.mutate({ feedbackId, linkId })}
            >
              <X className="size-3.5" />
            </Button>
          </div>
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
