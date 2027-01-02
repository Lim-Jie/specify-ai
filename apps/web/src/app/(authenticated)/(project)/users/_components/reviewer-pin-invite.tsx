import { buildSpecifyInvite } from "@/app/_domains/project/_helpers/specify-invite";
import { CopyButton } from "@workspace/ui/components/copy-button";

type ReviewerPinInviteProps = {
  pin: string;
  /** The site address of the Project the PIN works on. */
  siteUrl: string;
};

/** A PIN, and the message to send with it. */
export function ReviewerPinInvite({ pin, siteUrl }: ReviewerPinInviteProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">
        PIN{" "}
        <span className="ml-1 font-mono text-base font-medium tracking-widest text-foreground">
          {pin}
        </span>
      </p>
      <CopyButton
        content={buildSpecifyInvite(siteUrl, pin)}
        variant="outline"
        size="sm"
      >
        Copy invite
      </CopyButton>
    </div>
  );
}
