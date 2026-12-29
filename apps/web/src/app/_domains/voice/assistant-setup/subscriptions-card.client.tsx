"use client";

import { ItemGroup } from "@workspace/ui/components/item";
import { Separator } from "@workspace/ui/components/separator";
import {
  type AssistantSetupProps,
  AssistantSetupLoader,
} from "./assistant-setup-loader.client";
import { ChatGptSubscription } from "./chatgpt-subscription.client";
import { ClaudeSubscription } from "./claude-subscription.client";
import { GrokSubscription } from "./grok-subscription.client";
import { ManagersOnlyNote } from "./managers-only-note";

/** The plans that the assistant can run on, on somebody's own computer. */
export function SubscriptionsCard() {
  return (
    <AssistantSetupLoader rows={3}>
      {(props) => <Subscriptions {...props} />}
    </AssistantSetupLoader>
  );
}

function Subscriptions({ organization, setup }: AssistantSetupProps) {
  const { subscriptions, canUpdate } = setup;
  if (!subscriptions) {
    return (
      <p className="text-sm text-muted-foreground">
        A Claude, ChatGPT or Grok subscription works only when Specify runs on
        your own computer, at localhost or 127.0.0.1: each provider allows a
        plan for its owner&apos;s own use. This server runs on an API key.
      </p>
    );
  }

  const common = { organization, setup };
  return (
    <ItemGroup className="gap-6">
      <ClaudeSubscription {...common} claude={subscriptions.claude} />
      <Separator />
      <ChatGptSubscription {...common} chatGpt={subscriptions.chatGpt} />
      <Separator />
      <GrokSubscription {...common} grok={subscriptions.grok} />
      {!canUpdate && <ManagersOnlyNote />}
    </ItemGroup>
  );
}
