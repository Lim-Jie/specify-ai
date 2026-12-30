"use client";

import {
  buildSlackAppUrl,
  SLACK_APPS_URL,
} from "@/app/_domains/integration/_helpers/slack/build-slack-app-url";
import { Button } from "@workspace/ui/components/button";
import { ExternalLink } from "lucide-react";
import { SlackTokenForm } from "./slack-token-form.client";

type SlackTokenStepsProps = {
  isReconnect: boolean;
};

/** Connecting with a token of the person's own Slack app, in three steps. */
export function SlackTokenSteps({ isReconnect }: SlackTokenStepsProps) {
  return (
    <ol className="flex flex-col gap-6 [counter-reset:step]">
      <Step title="Create the Slack app">
        {isReconnect && (
          <p>
            If the app is still on{" "}
            <a
              href={SLACK_APPS_URL}
              target="_blank"
              rel="noreferrer"
              className="text-foreground underline underline-offset-4"
            >
              your apps page in Slack
            </a>
            , open it there and go to step 2. If not, create it again.
          </p>
        )}
        <p>
          Slack opens with everything filled in. Choose the workspace, then
          select Next and Create.
        </p>
        <Button variant="outline" size="sm" className="w-fit" asChild>
          <a href={buildSlackAppUrl()} target="_blank" rel="noreferrer">
            Create the app in Slack
            <ExternalLink aria-hidden />
          </a>
        </Button>
      </Step>
      <Step title="Install it">
        <p>
          In the app, open Install App and select Install to Workspace. Then
          select Allow.
        </p>
      </Step>
      <Step title="Paste its token">
        <p>
          The same page now shows the Bot User OAuth Token. Copy it and paste it
          here.
        </p>
        <SlackTokenForm isReconnect={isReconnect} />
      </Step>
    </ol>
  );
}

type StepProps = {
  title: string;
  children: React.ReactNode;
};

function Step({ title, children }: StepProps) {
  return (
    <li className="flex flex-col gap-2 text-sm text-muted-foreground [counter-increment:step]">
      <h3 className="flex items-center gap-2.5 font-medium text-foreground before:flex before:size-6 before:shrink-0 before:items-center before:justify-center before:rounded-full before:border before:text-xs before:tabular-nums before:content-[counter(step)]">
        {title}
      </h3>
      <div className="flex flex-col gap-3 sm:pl-8.5">{children}</div>
    </li>
  );
}
