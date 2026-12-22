import { cn } from "@workspace/ui/lib/utils";

type SiteUrlLinkProps = {
  siteUrl: string;
  className?: string;
};

/** A Project's site address in full, scheme included, opening in a new tab. */
export function SiteUrlLink({ siteUrl, className }: SiteUrlLinkProps) {
  return (
    <a
      href={siteUrl}
      target="_blank"
      rel="noreferrer"
      className={cn("underline-offset-4 hover:underline", className)}
    >
      {siteUrl}
    </a>
  );
}
