import { TextWithColors } from "@/app/_domains/feedback/_components/text-with-colors";
import { cn } from "@workspace/ui/lib/utils";

import { splitMessageText } from "../_helpers/split-message-text";

type MessageTextProps = {
  text: string;
  codeClassName?: string;
};

/** What someone said, with its code, web addresses and colours made out. */
export function MessageText({
  text,
  codeClassName = "bg-foreground/10",
}: MessageTextProps) {
  return splitMessageText(text).map((part, index) => {
    switch (part.kind) {
      case "text":
        return (
          <TextWithColors
            key={index}
            text={part.text}
            colorClassName="text-foreground"
          />
        );
      case "code":
        return (
          <code
            key={index}
            className={cn(
              "rounded px-1 py-0.5 font-mono text-[0.85em]",
              codeClassName,
            )}
          >
            <TextWithColors text={part.text} colorClassName="text-foreground" />
          </code>
        );
      case "codeBlock":
        return (
          <pre
            key={index}
            className={cn(
              "my-1 rounded-md px-2.5 py-2 font-mono text-[0.85em] wrap-anywhere whitespace-pre-wrap",
              codeClassName,
            )}
          >
            <code>
              <TextWithColors
                text={part.text}
                colorClassName="text-foreground"
              />
            </code>
          </pre>
        );
      case "link":
        return (
          <a
            key={index}
            href={part.href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:no-underline"
          >
            {part.text}
          </a>
        );
    }
  });
}
