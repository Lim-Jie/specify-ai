"use client";

import { CodeSnippet } from "@/app/_components/code-snippet";
import { SPECIFY_INSTALL_COMMAND } from "@/app/_domains/project/_helpers/specify-snippets";
import { InstallSnippet } from "@/app/_domains/project/install-snippet/install-snippet.client";
import { useInstanceOrigin } from "@/app/_hooks/use-instance-origin";
import { Button } from "@workspace/ui/components/button";
import { ArrowRight } from "lucide-react";

type InstallSnippetStepProps = {
  projectId: string;
  onNext: () => void;
};

export function InstallSnippetStep({
  projectId,
  onNext,
}: InstallSnippetStepProps) {
  const origin = useInstanceOrigin();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">Install Specify</h1>
        <p className="text-sm text-muted-foreground">
          Install the package, then add it to your root layout.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <CodeSnippet language="Shell" code={SPECIFY_INSTALL_COMMAND} />
        <InstallSnippet publicId={projectId} origin={origin} />
      </div>

      <Button onClick={onNext} className="self-end">
        Done
        <ArrowRight className="size-4" />
      </Button>
    </div>
  );
}
