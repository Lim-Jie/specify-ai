import {
  splitCodeTokens,
  type CodeLanguage,
} from "@/utils/code/split-code-tokens";
import { CopyButton } from "@workspace/ui/components/copy-button";

type CodeSnippetProps = {
  code: string;
  language: CodeLanguage;
  /** Chooses between versions of the code, beside the copy button. */
  picker?: React.ReactNode;
};

const TOKEN_CLASS_NAMES = {
  plain: undefined,
  name: "text-code-name",
  string: "text-code-string",
};

/** Code to copy, dark in both themes, with its language and line numbers. */
export function CodeSnippet({ code, language, picker }: CodeSnippetProps) {
  return (
    <figure className="overflow-hidden rounded-lg bg-code text-code-foreground">
      <figcaption className="flex items-center justify-between bg-code-header py-1.5 pr-2 pl-4 text-xs font-medium">
        {language}
        <div className="flex items-center gap-1">
          {picker}
          <CopyButton
            content={code}
            variant="ghost"
            size="icon-xs"
            aria-label="Copy"
            className="text-code-muted hover:bg-code hover:text-code-foreground dark:hover:bg-code"
          />
        </div>
      </figcaption>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-5.5">
        <code className="block w-max [counter-reset:line]">
          {code.split("\n").map((line, lineIndex) => (
            <span
              key={lineIndex}
              // The number is generated, so it is never part of a selection.
              className="flex gap-4 [counter-increment:line] before:w-[2ch] before:shrink-0 before:text-right before:text-code-muted before:content-[counter(line)]"
            >
              <span>
                {splitCodeTokens(line, language).map(
                  ({ text, kind }, tokenIndex) => (
                    <span key={tokenIndex} className={TOKEN_CLASS_NAMES[kind]}>
                      {text}
                    </span>
                  ),
                )}
              </span>
            </span>
          ))}
        </code>
      </pre>
    </figure>
  );
}
