import { cn } from "@workspace/ui/lib/utils";

import { MessageText } from "./message-text";
import { MessageTime } from "./message-time";

type TranscriptBubbleProps = {
  message: { role: string; text: string; at: Date; interrupted: boolean };
  reviewerName: string;
};

/** The assistant speaks on the left, the Reviewer on the right. */
export function TranscriptBubble({
  message,
  reviewerName,
}: TranscriptBubbleProps) {
  const isReviewer = message.role === "user";

  return (
    <li
      className={cn(
        "flex flex-col gap-1.5",
        isReviewer ? "items-end" : "items-start",
      )}
    >
      <div
        className={cn(
          "flex max-w-full items-baseline gap-3 text-sm",
          !isReviewer && "w-full justify-between",
        )}
      >
        <span className="min-w-0 truncate font-medium">
          {isReviewer ? reviewerName : "Assistant"}
        </span>
        <MessageTime at={message.at} />
      </div>
      <div
        className={cn(
          "max-w-[min(65ch,85%)] text-base wrap-anywhere whitespace-pre-wrap",
          isReviewer && "rounded-xl bg-muted px-4 py-2.5",
        )}
      >
        <MessageText text={message.text} />
        {message.interrupted && (
          <span className="text-muted-foreground"> (interrupted)</span>
        )}
      </div>
    </li>
  );
}
