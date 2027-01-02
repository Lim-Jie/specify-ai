import {
  SettingsCard,
  SettingsRow,
} from "@/app/(authenticated)/_components/settings-section";
import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { AiKeysCard } from "@/app/_domains/voice/assistant-setup/ai-keys-card.client";
import { RequiredMark } from "@/app/_domains/voice/assistant-setup/required-mark";
import { RequirementState } from "@/app/_domains/voice/assistant-setup/requirement-state.client";
import { SpeechKeyCard } from "@/app/_domains/voice/assistant-setup/speech-key-card.client";
import { SubscriptionsCard } from "@/app/_domains/voice/assistant-setup/subscriptions-card.client";
import { IntegrationGroup } from "./_components/integration-group";
import { AgentTokensSection } from "./_features/agent-tokens/agent-tokens-section.client";
import { ServiceList } from "./_features/services/service-list.client";
import { WebhooksSection } from "./_features/webhooks/webhooks-section.client";
import { findReturnedService } from "./_helpers/find-returned-service";

export default async function IntegrationsPage({
  searchParams,
}: PageProps<"/integrations">) {
  // A person who comes back from GitHub, Trello or another service lands here.
  const params = await searchParams;

  return (
    <DashboardPageContent
      title="Integrations"
      description={
        <>
          <span aria-hidden className="text-destructive">
            *
          </span>{" "}
          Required for the voice assistant: an AI provider and a speech-to-text
          key. Everything else is optional.
        </>
      }
      width="settings"
      breadcrumbs={[{ label: "Integrations" }]}
    >
      <div className="flex flex-col gap-12">
        <IntegrationGroup
          id="subscriptions"
          title="Subscription integrations"
          description="Run the voice assistant on a plan you already pay for. Each provider allows a plan for your own use only, so this works while Specify runs on your own computer."
        >
          <SettingsCard>
            <SettingsRow
              id="ai"
              label={
                <h3>
                  AI provider <RequiredMark />
                </h3>
              }
              description="Sign in with a subscription here, or add an API key below. One of them is enough."
            >
              <RequirementState need="ai" />
            </SettingsRow>
            <div className="p-5 md:p-6">
              <SubscriptionsCard />
            </div>
          </SettingsCard>
        </IntegrationGroup>

        <IntegrationGroup
          id="api-keys"
          title="API key integrations"
          description="Paste a key from a provider, and pay that provider for what you use."
        >
          <SettingsCard>
            <SettingsRow
              id="ai-key"
              label={
                <h3>
                  AI provider <RequiredMark />
                </h3>
              }
              description={
                <div className="flex flex-col gap-3">
                  <p>
                    Not needed with a subscription. The key in use answers in
                    every project of the organization.
                  </p>
                  <RequirementState need="ai" />
                </div>
              }
            >
              <AiKeysCard />
            </SettingsRow>

            <SettingsRow
              id="speech-to-text"
              label={
                <h3>
                  Speech to text <RequiredMark />
                </h3>
              }
              description={
                <div className="flex flex-col gap-3">
                  <p>
                    Turns what people say into text for the voice assistant. Its
                    own voice comes from the voice server and needs no key.
                  </p>
                  <RequirementState need="speech" />
                </div>
              }
            >
              <SpeechKeyCard />
            </SettingsRow>
          </SettingsCard>
        </IntegrationGroup>

        <IntegrationGroup
          id="recommended"
          title="Recommended"
          description="Not required. They bring feedback to where your team already works."
        >
          <ServiceList
            returnedFrom={findReturnedService(params)}
            githubOutcome={
              typeof params.github === "string" ? params.github : undefined
            }
            isTrelloCancelled={params.trello === "cancelled"}
          />
        </IntegrationGroup>

        <IntegrationGroup
          id="developer-access"
          title="API and webhooks"
          description="For your own code. Nothing here connects a service."
        >
          <div className="mt-2 flex flex-col gap-10">
            <AgentTokensSection />
            <WebhooksSection />
          </div>
        </IntegrationGroup>
      </div>
    </DashboardPageContent>
  );
}
