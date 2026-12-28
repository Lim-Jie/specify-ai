import { buttonVariants } from "@workspace/ui/components/button";
import { cn } from "@workspace/ui/lib/utils";
import { ChevronDown, Wrench } from "lucide-react";

import type { ToolLog } from "../_helpers/to-transcript-entries";
import { MessageText } from "./message-text";
import { MessageTime } from "./message-time";
import { TranscriptMark } from "./transcript-mark";

type TranscriptToolLogProps = {
  log: ToolLog<{ text: string; at: Date }>;
};

/** A run of what the assistant did, closed until someone asks. */
export function TranscriptToolLog({ log }: TranscriptToolLogProps) {
  const { toolCount, failedCount, lines } = log;

  return (
    <li>
      {/* Not the Collapsible: the browser's own search finds words in closed
          details and opens them. */}
      <details className="group">
        <summary
          className={cn(
            buttonVariants({ variant: "secondary", size: "sm" }),
            "h-7 rounded-full border border-border px-2.5 text-xs font-normal text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden",
          )}
        >
          <Wrench className="size-3" aria-hidden />
          <span>
            {toolCount} {toolCount === 1 ? "tool" : "tools"} used
            {failedCount > 0 && (
              <>
                ,{" "}
                <span className="font-medium text-foreground">
                  {failedCount} failed
                </span>
              </>
            )}
          </span>
          <ChevronDown
            className="size-3 transition-transform group-open:rotate-180"
            aria-hidden
          />
        </summary>
        <ol className="mt-2 ml-3 flex flex-col gap-2 border-l pl-3">
          {lines.map((line) =>
            line.kind === "message" ? (
              <li
                key={line.key}
                className="flex items-baseline gap-3 text-xs text-muted-foreground"
              >
                <div className="min-w-0 flex-1 wrap-anywhere whitespace-pre-wrap">
                  <MessageText text={line.message.text} />
                </div>
                <MessageTime at={line.message.at} />
              </li>
            ) : (
              <TranscriptMark key={line.key} mark={line} />
            ),
          )}
        </ol>
      </details>
    </li>
  );
}
