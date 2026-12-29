import { OpenAiIcon } from "@workspace/ui/components/icons/openai-icon";

export const CHATGPT_USAGE_URL = "https://chatgpt.com/settings/usage";

/** Where the assistant runs on the plan, OpenAI wants it said, with this link. */
export function ChatGptPlanNote() {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
      <OpenAiIcon className="size-4 shrink-0 text-foreground" aria-hidden />
      Using ChatGPT plan
      <a
        href={CHATGPT_USAGE_URL}
        target="_blank"
        rel="noreferrer"
        className="text-foreground underline underline-offset-4"
      >
        Manage usage
        <span className="sr-only"> on ChatGPT, in a new tab</span>
      </a>
    </p>
  );
}
