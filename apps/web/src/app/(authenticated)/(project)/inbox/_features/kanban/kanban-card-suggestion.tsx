import { ArrowRight } from "lucide-react";

type KanbanCardSuggestionProps = {
  beforeUrl: string | null;
  afterUrl: string | null;
};

/** The page before and after, small. One picture alone takes the whole width. */
export function KanbanCardSuggestion({
  beforeUrl,
  afterUrl,
}: KanbanCardSuggestionProps) {
  if (!beforeUrl && !afterUrl) return null;
  return (
    <div className="mt-2 flex items-center gap-1.5">
      {beforeUrl && (
        <SuggestionThumbnail
          src={beforeUrl}
          alt="Page before the suggested changes"
        />
      )}
      {beforeUrl && afterUrl && (
        <ArrowRight
          className="size-3 shrink-0 text-muted-foreground"
          aria-hidden
        />
      )}
      {afterUrl && (
        <SuggestionThumbnail
          src={afterUrl}
          alt="Page with the suggested changes"
        />
      )}
    </div>
  );
}

type SuggestionThumbnailProps = {
  src: string;
  alt: string;
};

function SuggestionThumbnail({ src, alt }: SuggestionThumbnailProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- screenshots come from the deployment's own storage host, which is not in the static remotePatterns allowlist
    <img
      src={src}
      alt={alt}
      loading="lazy"
      // The card is dragged, not its picture.
      draggable={false}
      className="aspect-[16/10] w-0 min-w-0 flex-1 rounded border object-cover object-top"
    />
  );
}
