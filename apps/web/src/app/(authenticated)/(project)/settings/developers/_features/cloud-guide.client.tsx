"use client";

import { IntegrationsLink } from "../_components/assistant-access-links";
import { GuideSection } from "../_components/guide-text";
import { GuidePage } from "../_components/guide-page";
import type { GuideProject } from "../_types/guide-project";
import { ConnectAssistantStep } from "./connect-assistant-step";
import { DevelopmentGuide } from "./development-guide.client";
import { EnvironmentTabs } from "./environment-tabs.client";
import { OtherDashboardNotice } from "./other-dashboard-notice";
import { ProductionGuide } from "./production-guide.client";

type CloudGuideProps = {
  project: GuideProject;
  origin: string;
  voiceAddress: string | null;
  /** The origin of the dashboard showing the guide. */
  dashboardOrigin: string;
};

export function CloudGuide({
  project,
  origin,
  voiceAddress,
  dashboardOrigin,
}: CloudGuideProps) {
  return (
    <GuidePage
      title="Cloud"
      intro={
        <>
          Use the hosted dashboard. The voice assistant runs on your
          organization&apos;s own <IntegrationsLink>API keys</IntegrationsLink>,
          one for an AI provider and one for speech to text.
        </>
      }
    >
      <GuideSection title="Add it to your site">
        <OtherDashboardNotice guide="cloud" dashboardOrigin={dashboardOrigin} />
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
