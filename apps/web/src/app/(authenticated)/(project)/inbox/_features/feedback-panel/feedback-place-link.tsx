import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { formatPagePath } from "../../_helpers/feedback-detail";

type FeedbackPageLinkProps = {
  pageUrl: string;
  textClassName: string;
};

/** The page of the site a Feedback is about. */
export function FeedbackPageLink({
  pageUrl,
  textClassName,
}: FeedbackPageLinkProps) {
  return (
    <a
      href={pageUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex max-w-full min-w-0 items-center gap-1 text-primary-text hover:underline"
      title={pageUrl}
    >
      <span className={textClassName}>{formatPagePath(pageUrl)}</span>
      <ExternalLink className="size-3.5 shrink-0" aria-hidden />
    </a>
  );
}

type FeedbackVideoLinkProps = {
  feedbackId: string;
  videoId: string;
  videoTitle: string | null;
};

/** The Video a Feedback is about, open at that Feedback. */
export function FeedbackVideoLink({
  feedbackId,
  videoId,
  videoTitle,
}: FeedbackVideoLinkProps) {
  return (
    <Link
      href={`/videos/${videoId}?feedbackId=${feedbackId}`}
      className="max-w-full min-w-0 text-primary-text hover:underline"
      title={videoTitle ?? undefined}
    >
      <span className="block truncate">{videoTitle}</span>
    </Link>
  );
}
