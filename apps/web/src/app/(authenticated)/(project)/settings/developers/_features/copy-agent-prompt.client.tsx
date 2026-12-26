"use client";

import { CopyButton } from "@workspace/ui/components/copy-button";
import { GUIDE_COLUMN } from "../_components/guide-text";

type CopyAgentPromptProps = {
  prompt: string;
};

export function CopyAgentPrompt({ prompt }: CopyAgentPromptProps) {
  return (
    <div
      className={`flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between ${GUIDE_COLUMN}`}
    >
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">Let your coding agent do it</p>
        <p className="text-sm text-muted-foreground">
          Paste the prompt into Claude Code or another agent, in your
          site&apos;s folder. It holds this project&apos;s ID and the steps
          below.
        </p>
      </div>
      <CopyButton
        content={prompt}
        variant="outline"
        size="sm"
        className="w-fit shrink-0"
      >
        Copy prompt
      </CopyButton>
    </div>
  );
}
