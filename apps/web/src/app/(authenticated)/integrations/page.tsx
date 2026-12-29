import { DashboardSection } from "@/app/(authenticated)/_features/dashboard/dashboard-section";
import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { AiKeysCard } from "@/app/_domains/voice/assistant-setup/ai-keys-card.client";
import { RequiredMark } from "@/app/_domains/voice/assistant-setup/required-mark";
import { RequirementState } from "@/app/_domains/voice/assistant-setup/requirement-state.client";
import { SpeechKeyCard } from "@/app/_domains/voice/assistant-setup/speech-key-card.client";
import { SubscriptionsCard } from "@/app/_domains/voice/assistant-setup/subscriptions-card.client";
import { Bot, KeyRound, Mic } from "lucide-react";
import { IntegrationGroup } from "./_components/integration-group";
import { IntegrationTitle } from "./_components/integration-title";
import { AgentTokensSection } from "./_features/agent-tokens/agent-tokens-section.client";
import { ServiceList } from "./_features/services/service-list.client";
import { WebhooksSection } from "./_features/webhooks/webhooks-section.client";
import { findReturnedService } from "./_helpers/find-returned-service";

const CARD_WIDTH = "lg:max-w-lg";

export default async function IntegrationsPage({
  searchParams,
}: PageProps<"/integrations">) {
  // A person who comes back from GitHub, Trello or another service lands here.
  const params = await searchParams;

  return (
    <DashboardPageContent breadcrumbs={[{ label: "Integrations" }]}>
      <div className="flex flex-col gap-16">
        <p className="-mb-8 text-sm text-muted-foreground">
          <span aria-hidden className="text-destructive">
            *
          </span>{" "}
          Required for the voice assistant: an AI provider and a speech-to-text
          key. Everything else is optional.
        </p>

        <IntegrationGroup
          id="subscriptions"
          title="Subscription integrations"
          description="Run the voice assistant on a plan you already pay for. Each provider allows a plan for your own use only, so this works while Specify runs on your own computer."
        >
          <DashboardSection
            id="ai"
            headingLevel={3}
            title={
              <IntegrationTitle icon={<Bot />}>
                AI provider <RequiredMark />
              </IntegrationTitle>
            }
            description={
              <AiProviderNeed>
                Sign in with a subscription here, or add an API key below. One
                of them is enough.
              </AiProviderNeed>
            }
            cardTitle="AI subscriptions"
            cardClassName={CARD_WIDTH}
          >
            <SubscriptionsCard />
          </DashboardSection>
        </IntegrationGroup>

        <IntegrationGroup
          id="api-keys"
          title="API key integrations"
          description="Paste a key from a provider, and pay that provider for what you use."
        >
          <DashboardSection
            id="ai-key"
            headingLevel={3}
            title={
              <IntegrationTitle icon={<KeyRound />}>
                AI provider <RequiredMark />
              </IntegrationTitle>
            }
            description={
              <AiProviderNeed>
                Not needed with a subscription. The key in use answers in every
                project of the organization.
              </AiProviderNeed>
            }
            cardTitle="AI provider keys"
            cardClassName={CARD_WIDTH}
          >
            <AiKeysCard />
          </DashboardSection>

          <DashboardSection
            id="speech-to-text"
            headingLevel={3}
            title={
              <IntegrationTitle icon={<Mic />}>
                Speech to text <RequiredMark />
              </IntegrationTitle>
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
            cardTitle="Speech-to-text key"
            cardClassName={CARD_WIDTH}
          >
            <SpeechKeyCard />
          </DashboardSection>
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
          <DashboardSection
            id="api-tokens"
            headingLevel={3}
            title={
              <IntegrationTitle icon={<KeyRound />}>
                API tokens
              </IntegrationTitle>
            }
            description="Tokens that authenticate the Specify MCP server and the REST API."
            cardTitle="API tokens"
            cardClassName={CARD_WIDTH}
          >
            <AgentTokensSection />
          </DashboardSection>

          <WebhooksSection />
        </IntegrationGroup>
      </div>
    </DashboardPageContent>
  );
}

type AiProviderNeedProps = {
  children: React.ReactNode;
};

/** Shown at both ways to connect, since either one meets the need. */
function AiProviderNeed({ children }: AiProviderNeedProps) {
  return (
    <div className="flex flex-col gap-3">
      <p>{children}</p>
      <RequirementState need="ai" />
    </div>
  );
}
