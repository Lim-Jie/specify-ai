"use client";

import { CodeSnippet } from "@/app/_components/code-snippet";
import {
  Code,
  GuideSection,
  GuideStep,
  GuideSteps,
  GuideTerms,
} from "../_components/guide-text";
import { IntegrationsLink } from "../_components/assistant-access-links";
import { GuidePage } from "../_components/guide-page";
import { CLONE_COMMAND } from "../_helpers/clone-command";
import type { GuideProject } from "../_types/guide-project";
import { ConnectAssistantStep } from "./connect-assistant-step";
import { DevelopmentGuide } from "./development-guide.client";
import { EnvironmentTabs } from "./environment-tabs.client";
import { OtherDashboardNotice } from "./other-dashboard-notice";
import { ProductionGuide } from "./production-guide.client";

const UPDATE_COMMANDS = [
  "# The database, and the uploaded files unless they are kept in S3.",
  `docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > specify-$(date +%F).dump`,
  "docker compose cp app:/data/storage ./storage-$(date +%F)",
  "git pull",
  "# Waits up to 8 minutes for open voice conversations to end.",
  "docker compose up -d --build",
].join("\n");

type SelfHostedGuideProps = {
  project: GuideProject;
  origin: string;
  voiceAddress: string | null;
  /** The origin of the dashboard showing the guide. */
  dashboardOrigin: string;
};

export function SelfHostedGuide({
  project,
  origin,
  voiceAddress,
  dashboardOrigin,
}: SelfHostedGuideProps) {
  return (
    <GuidePage
      title="Self-hosted"
      intro={
        <>
          Run Specify on your own server with Docker. The voice assistant runs
          on each organization&apos;s own{" "}
          <IntegrationsLink>API keys</IntegrationsLink>, or on the server&apos;s
          keys for all of them.
        </>
      }
    >
      <GuideSection title="Set up the server">
        <GuideSteps>
          <GuideStep
            title="Get the code"
            sentence="On the server, which needs Docker with Compose."
          >
            <CodeSnippet language="Shell" code={CLONE_COMMAND} />
          </GuideStep>
          <GuideStep
            title="Fill in the settings"
            sentence={
              <>
                The file explains each one. Make each secret with{" "}
                <Code>openssl rand -hex 32</Code>.
              </>
            }
          >
            <CodeSnippet language="Shell" code="cp .env.docker.example .env" />
          </GuideStep>
          <GuideStep title="Start it">
            <CodeSnippet language="Shell" code="docker compose up -d --build" />
          </GuideStep>
          <GuideStep title="Serve it over HTTPS">
            <GuideTerms
              terms={[
                {
                  term: "Reverse proxy",
                  description: (
                    <>
                      Serve ports <Code>3000</Code> and <Code>7880</Code> over
                      HTTPS, and answer 404 for <Code>/api/internal</Code>. Set{" "}
                      <Code>X-Real-IP</Code> and <Code>X-Forwarded-For</Code> to
                      the visitor&apos;s address: rate limits count by it.
                    </>
                  ),
                },
                {
                  term: "Firewall",
                  description: (
                    <>
                      Open <Code>7881/tcp</Code> and <Code>7882/udp</Code> for
                      the audio. Keep <Code>8288</Code> closed: it has no login.
                    </>
                  ),
                },
              ]}
            />
          </GuideStep>
          <GuideStep
            title="Add API keys"
            sentence={
              <>
                Each organization adds its own on the Integrations page, for any
                AI provider and for speech to text. For organizations without
                them, set the server&apos;s keys in <Code>.env</Code> and run
                the start command again.
              </>
            }
          >
            <CodeSnippet
              language="Shell"
              code={
                'ANTHROPIC_API_KEY="sk-ant-api03-..."\nSONIOX_API_KEY="..."'
              }
            />
          </GuideStep>
          <GuideStep
            title="Update it"
            sentence="Back up first: each start applies the new version's database changes."
          >
            <CodeSnippet language="Shell" code={UPDATE_COMMANDS} />
          </GuideStep>
        </GuideSteps>
      </GuideSection>
      <GuideSection title="Add it to your site">
        <OtherDashboardNotice
          guide="self-hosted"
          dashboardOrigin={dashboardOrigin}
        />
        <EnvironmentTabs
          development={
            <DevelopmentGuide
              project={project}
              origin={origin}
              assistantStep={<ConnectAssistantStep />}
            />
          }
          production={
            <ProductionGuide
              project={project}
              origin={origin}
              voiceAddress={voiceAddress}
              assistantStep={<ConnectAssistantStep />}
            />
          }
        />
      </GuideSection>
    </GuidePage>
  );
}
