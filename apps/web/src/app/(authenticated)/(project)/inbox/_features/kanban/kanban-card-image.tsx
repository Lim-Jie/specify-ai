import type { ListFeedbackOutput } from "../../_services/list-feedback";

type KanbanCardImageProps = {
  feedback: Pick<
    ListFeedbackOutput[number],
    "screenshotUrl" | "screenshotAfterUrl"
  >;
};

/** The page with the suggested changes, or as it was when none were made. */
export function KanbanCardImage({ feedback }: KanbanCardImageProps) {
  const { screenshotUrl, screenshotAfterUrl } = feedback;
  const src = screenshotAfterUrl ?? screenshotUrl;
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- screenshots come from the deployment's own storage host, which is not in the static remotePatterns allowlist
    <img
      src={src}
      alt={
        screenshotAfterUrl
          ? "Page with the suggested changes"
          : "Page screenshot"
      }
      loading="lazy"
      // The card is dragged, not its picture.
      draggable={false}
      className="aspect-[3/2] w-full border-y object-cover object-top"
    />
  );
}
