import { GITHUB_REPO_URL, SOURCE_URL } from "@/app/_constants/app";
import { cn } from "@workspace/ui/lib/utils";

type SourceCreditProps = {
  className?: string;
};

/** Required: the licence asks for the credit and for a link to the source. */
export function SourceCredit({ className }: SourceCreditProps) {
  return (
    <p className={cn("text-xs text-muted-foreground", className)}>
      Based on{" "}
      <a
        href={GITHUB_REPO_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="underline underline-offset-4 hover:text-foreground"
      >
        Faster Fixes
      </a>
      , AGPL-3.0.{" "}
      <a
        href={SOURCE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="whitespace-nowrap underline underline-offset-4 hover:text-foreground"
      >
        Source code
      </a>
    </p>
  );
}
