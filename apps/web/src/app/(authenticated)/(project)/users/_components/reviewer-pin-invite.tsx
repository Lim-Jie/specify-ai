import { buildSpecifyInvite } from "@/app/_domains/project/_helpers/specify-invite";
import { CopyButton } from "@workspace/ui/components/copy-button";

type ReviewerPinInviteProps = {
  pin: string;
  /** The domain of the Project the PIN works on. */
  siteDomain: string;
};

/** A PIN, and the message to send with it. */
export function ReviewerPinInvite({ pin, siteDomain }: ReviewerPinInviteProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-xs text-muted-foreground">
        PIN{" "}
        <span className="ml-1 font-mono text-sm font-medium tracking-widest text-foreground">
          {pin}
        </span>
      </p>
      <CopyButton
        content={buildSpecifyInvite(siteDomain, pin)}
        variant="outline"
        size="sm"
        className="h-7 text-xs"
      >
        Copy invite
      </CopyButton>
    </div>
  );
}
