"use client";

import {
  buildSlackAppUrl,
  SLACK_APPS_URL,
} from "@/app/_domains/integration/_helpers/slack/build-slack-app-url";
import { Button } from "@workspace/ui/components/button";
import { ExternalLink } from "lucide-react";
import { ServiceStep } from "../../_components/service-set-up";
import { SlackTokenForm } from "./slack-token-form.client";

type SlackTokenStepsProps = {
  isReconnect: boolean;
};

/** Connecting with a token of the person's own Slack app, in three steps. */
export function SlackTokenSteps({ isReconnect }: SlackTokenStepsProps) {
  return (
    <ol className="flex flex-col gap-8">
      <ServiceStep
        number={1}
        title="Create the Slack app"
        explanation={
          <>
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
          </>
        }
      >
        <Button variant="outline" className="self-start" asChild>
          <a href={buildSlackAppUrl()} target="_blank" rel="noreferrer">
            Create the app in Slack
            <ExternalLink aria-hidden />
          </a>
        </Button>
      </ServiceStep>
      <ServiceStep
        number={2}
        title="Install it"
        explanation={
          <p>
            In the app, open Install App and select Install to Workspace. Then
            select Allow.
          </p>
        }
      />
      <ServiceStep
        number={3}
        title="Paste its token"
        explanation={
          <p>
            The same page now shows the Bot User OAuth Token. Copy it and paste
            it here.
          </p>
        }
      >
        <SlackTokenForm isReconnect={isReconnect} />
      </ServiceStep>
    </ol>
  );
}
