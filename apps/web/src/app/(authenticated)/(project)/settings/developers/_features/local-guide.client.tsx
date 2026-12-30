"use client";

import { CodeSnippet } from "@/app/_components/code-snippet";
import {
  Code,
  GUIDE_COLUMN,
  GUIDE_LINK,
  GuideSection,
  GuideStep,
  GuideSteps,
} from "../_components/guide-text";
import {
  ClaudeSubscriptionLink,
  IntegrationsLink,
} from "../_components/assistant-access-links";
import { GuidePage } from "../_components/guide-page";
import { buildLocalAgentPrompt } from "../_helpers/build-local-agent-prompt";
import { CLONE_COMMAND } from "../_helpers/clone-command";
import type { GuideProject } from "../_types/guide-project";
import { CopyAgentPrompt } from "./copy-agent-prompt.client";
import { DevelopmentGuide } from "./development-guide.client";
import { OtherDashboardNotice } from "./other-dashboard-notice";

const CLAUDE_CODE_SETUP_URL = "https://code.claude.com/docs/en/setup";

type LocalGuideProps = {
  project: GuideProject;
  origin: string;
  /** Where browsers reach the local voice server. */
  voiceAddress: string | null;
  /** The origin of the dashboard showing the guide. */
  dashboardOrigin: string;
  /** The folder Specify runs from, when the dashboard can tell. */
  checkoutPath: string | null;
};

export function LocalGuide({
  project,
  origin,
  voiceAddress,
  dashboardOrigin,
  checkoutPath,
}: LocalGuideProps) {
  return (
    <GuidePage
      title="Local"
      intro={
        <>
          Run all of Specify on your computer to try it yourself. The voice
          assistant runs on your{" "}
          <ClaudeSubscriptionLink>Claude subscription</ClaudeSubscriptionLink>,
          or on{" "}
          <IntegrationsLink>
            a ChatGPT or Grok subscription or an API key
          </IntegrationsLink>{" "}
          if you connect one.
        </>
      }
    >
      <GuideSection title="Run Specify">
        <GuideSteps>
          <GuideStep
            title="Get the code"
            sentence="You need Node.js 22 or newer, pnpm 10 and Docker."
          >
            <CodeSnippet
              language="Shell"
              code={`${CLONE_COMMAND}\npnpm install`}
            />
          </GuideStep>
          <GuideStep
            title="Sign in to Claude Code"
            sentence={
              <>
                With the Claude subscription the assistant should use. Specify
                never sees your sign-in: Claude Code keeps it.{" "}
                <a
                  href={CLAUDE_CODE_SETUP_URL}
                  target="_blank"
                  rel="noreferrer"
                  className={GUIDE_LINK}
                >
                  Install Claude Code
                </a>{" "}
                first if you have not. Skip this to connect another AI provider
                once Specify runs.
              </>
            }
          >
            <CodeSnippet language="Shell" code="claude auth login" />
          </GuideStep>
          <GuideStep
            title="Start it"
            sentence={
              <>
                The dashboard opens on <Code>localhost:3100</Code>, with a demo
                shop to try and how Claude is signed in.
              </>
            }
          >
            <CodeSnippet language="Shell" code="pnpm dev:all" />
          </GuideStep>
          <GuideStep
            title="Let it hear you"
            sentence={
              <>
                Add a speech-to-text key on the{" "}
                <IntegrationsLink>Integrations page</IntegrationsLink>. Without
                one you can type to the assistant, but not talk.
              </>
            }
          />
        </GuideSteps>
        <p className={`text-sm text-muted-foreground ${GUIDE_COLUMN}`}>
          Each provider allows a subscription for your own use only: internal
          testing on this computer, never other people or a production site.
          Remove it any time on the Integrations page.
        </p>
      </GuideSection>
      <GuideSection title="Add it to your site">
        <OtherDashboardNotice guide="local" dashboardOrigin={dashboardOrigin} />
        <CopyAgentPrompt
          prompt={buildLocalAgentPrompt({
            projectName: project.name,
            projectId: project.publicId,
            origin,
            voiceAddress,
            checkoutPath,
          })}
        />
        <DevelopmentGuide project={project} origin={origin} />
      </GuideSection>
    </GuidePage>
  );
}
