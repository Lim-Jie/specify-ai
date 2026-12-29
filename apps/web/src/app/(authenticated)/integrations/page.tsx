import { DashboardSection } from "@/app/(authenticated)/_features/dashboard/dashboard-section";
import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { AiKeysCard } from "@/app/_domains/voice/assistant-setup/ai-keys-card.client";
import { RequiredMark } from "@/app/_domains/voice/assistant-setup/required-mark";
import { RequirementState } from "@/app/_domains/voice/assistant-setup/requirement-state.client";
import { SpeechKeyCard } from "@/app/_domains/voice/assistant-setup/speech-key-card.client";
import { SubscriptionsCard } from "@/app/_domains/voice/assistant-setup/subscriptions-card.client";
import { GithubIcon } from "@workspace/ui/components/icons/github-icon";
import { JiraIcon } from "@workspace/ui/components/icons/jira-icon";
import { LinearIcon } from "@workspace/ui/components/icons/linear-icon";
import { SlackIcon } from "@workspace/ui/components/icons/slack-icon";
import { TrelloIcon } from "@workspace/ui/components/icons/trello-icon";
import { Bot, KeyRound, Mic } from "lucide-react";
import { IntegrationGroup } from "./_components/integration-group";
import { IntegrationTitle } from "./_components/integration-title";
import { AgentTokensSection } from "./_features/agent-tokens/agent-tokens-section.client";
import { GitHubIntegrationSection } from "./_features/github/github-integration-section.client";
import { JiraIntegrationSection } from "./_features/jira/jira-integration-section.client";
import { LinearIntegrationSection } from "./_features/linear/linear-integration-section.client";
import { SlackIntegrationSection } from "./_features/slack/slack-integration-section.client";
import { TrelloIntegrationSection } from "./_features/trello/trello-integration-section.client";
import { WebhooksSection } from "./_features/webhooks/webhooks-section.client";

const CARD_WIDTH = "lg:max-w-lg";

export default async function IntegrationsPage({
  searchParams,
}: PageProps<"/integrations">) {
  // The Trello callback lands here with `?trello=cancelled` when the User
  // declined the consent screen, and the GitHub round trip with how it ended.
  const { trello, github } = await searchParams;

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
          <DashboardSection
            id="github"
            headingLevel={3}
            title={
              <IntegrationTitle icon={<GithubIcon />}>GitHub</IntegrationTitle>
            }
            description="Connect your GitHub account to automatically create issues from feedback."
            cardTitle="GitHub integration"
            cardClassName={CARD_WIDTH}
          >
            <GitHubIntegrationSection
              outcome={typeof github === "string" ? github : undefined}
            />
          </DashboardSection>

          <DashboardSection
            id="linear"
            headingLevel={3}
            title={
              <IntegrationTitle icon={<LinearIcon colored />}>
                Linear
              </IntegrationTitle>
            }
            description="Connect your Linear workspace to mirror feedback into Linear as issues."
            cardTitle="Linear integration"
            cardClassName={CARD_WIDTH}
          >
            <LinearIntegrationSection />
          </DashboardSection>

          <DashboardSection
            id="jira"
            headingLevel={3}
            title={
              <IntegrationTitle icon={<JiraIcon colored />}>
                Jira
              </IntegrationTitle>
            }
            description="Connect your Jira Cloud site to mirror feedback into Jira as issues."
            cardTitle="Jira integration"
            cardClassName={CARD_WIDTH}
          >
            <JiraIntegrationSection />
          </DashboardSection>

          <DashboardSection
            id="trello"
            headingLevel={3}
            title={
              <IntegrationTitle icon={<TrelloIcon colored />}>
                Trello
              </IntegrationTitle>
            }
            description="Connect your Trello account to mirror feedback into Trello as cards."
            cardTitle="Trello integration"
            cardClassName={CARD_WIDTH}
          >
            <TrelloIntegrationSection
              consentCancelled={trello === "cancelled"}
            />
          </DashboardSection>

          <DashboardSection
            id="slack"
            headingLevel={3}
            title={
              <IntegrationTitle icon={<SlackIcon colored />}>
                Slack
              </IntegrationTitle>
            }
            description="Connect your Slack workspace to get a message when new feedback arrives."
            cardTitle="Slack integration"
            cardClassName={CARD_WIDTH}
          >
            <SlackIntegrationSection />
          </DashboardSection>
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
