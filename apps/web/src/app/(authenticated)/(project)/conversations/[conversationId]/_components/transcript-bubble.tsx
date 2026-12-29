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
          "flex max-w-full items-baseline gap-3",
          !isReviewer && "w-full justify-between",
        )}
      >
        <span
          className={cn(
            "min-w-0 truncate text-xs font-medium",
            !isReviewer && "text-muted-foreground",
          )}
        >
          {isReviewer ? reviewerName : "Assistant"}
        </span>
        <MessageTime at={message.at} />
      </div>
      <div
        className={cn(
          "max-w-[min(65ch,85%)] rounded-2xl px-3 py-2 text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap",
          isReviewer ? "bg-blue-600 text-white" : "bg-secondary",
        )}
      >
        <MessageText
          text={message.text}
          codeClassName={isReviewer ? "bg-black/20" : undefined}
        />
        {message.interrupted && (
          <span className={cn(!isReviewer && "text-muted-foreground")}>
            {" "}
            (interrupted)
          </span>
        )}
      </div>
    </li>
  );
}
