import { TextWithColors } from "@/app/_domains/feedback/_components/text-with-colors";

import { splitMessageText } from "../_helpers/split-message-text";

type MessageTextProps = {
  text: string;
};

/** What someone said, with its code, web addresses and colours made out. */
export function MessageText({ text }: MessageTextProps) {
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
            className="rounded-sm bg-foreground/10 px-1 py-0.5 font-mono text-[0.875em]"
          >
            <TextWithColors text={part.text} colorClassName="text-foreground" />
          </code>
        );
      case "codeBlock":
        return (
          <pre
            key={index}
            className="my-2 rounded-lg bg-foreground/10 px-3 py-2.5 font-mono text-[0.875em] wrap-anywhere whitespace-pre-wrap"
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
