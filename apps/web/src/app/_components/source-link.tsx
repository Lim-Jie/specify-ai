import { SOURCE_URL } from "@/app/_constants/app";
import { cn } from "@workspace/ui/lib/utils";

type SourceLinkProps = {
  className?: string;
};

/** Required: AGPL-3.0 has everybody who uses this over a network offered its source. */
export function SourceLink({ className }: SourceLinkProps) {
  return (
    <p className={cn("text-xs text-muted-foreground", className)}>
      AGPL-3.0.{" "}
      <a
        href={SOURCE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="whitespace-nowrap underline underline-offset-4 transition-colors hover:text-foreground"
      >
        Source code
      </a>
    </p>
  );
}
