import type { GetClaudeConnectionOutput } from "@/app/(authenticated)/account/settings/_services/get-claude-connection";

export type ClaudeStatusLine = {
  icon: "apiKey" | "subscription" | "noKey" | "warning";
  title: string;
  plan?: string | null;
  description: string;
  action: string;
  needsAction: boolean;
};

type DescribeClaudeStatusInput = {
  connection: GetClaudeConnectionOutput;
  isCloud: boolean;
};

/**
 * What the voice assistant runs on, in one line. An API key always comes
 * before the subscription, as on the voice server.
 */
export function describeClaudeStatus({
  connection: { apiKey, claudeSubscription, canUpdate },
  isCloud,
}: DescribeClaudeStatusInput): ClaudeStatusLine {
  // A removed subscription reads as no connection at all.
  const subscription =
    claudeSubscription?.isRemoved === false ? claudeSubscription : null;
  if (apiKey?.isReadable) {
    return {
      icon: "apiKey",
      title: "Claude API key",
      description: `Ending in ${apiKey.lastFour}.`,
      action: "Manage",
      needsAction: false,
    };
  }
  if (apiKey) {
    return {
      icon: "warning",
      title: "The Claude API key can't be read",
      description: canUpdate
        ? "Add it again to turn the voice assistant back on."
        : "The voice assistant is off until an owner or admin adds it again.",
      action: canUpdate ? "Fix" : "View",
      needsAction: true,
    };
  }
  if (subscription?.planUsage?.status === "rejected") {
    return {
      icon: "warning",
      title: "Claude subscription limit reached",
      description: "The voice assistant is off until the limit resets.",
      action: canUpdate ? "Use an API key" : "View",
      needsAction: true,
    };
  }
  if (subscription?.status?.isSignedIn) {
    return {
      icon: "subscription",
      title: "Claude subscription",
      plan: subscription.status.plan,
      description: "Signed in with Claude Code on this computer.",
      action: "Manage",
      needsAction: false,
    };
  }
  if (subscription) {
    return {
      icon: "subscription",
      title: subscription.status
        ? "Claude Code is signed out"
        : "Claude Code not found",
      description: "Sign in with Claude Code, or add a Claude API key.",
      action: "Set up",
      needsAction: true,
    };
  }
  // Removed on a local instance, where it can be used again.
  if (claudeSubscription) {
    return {
      icon: "noKey",
      title: "No Claude connection",
      description: canUpdate
        ? "Use this computer's Claude subscription or add an API key."
        : "An owner or admin can set it up.",
      action: canUpdate ? "Set up" : "View",
      // The voice server may carry a key the dashboard cannot see.
      needsAction: false,
    };
  }
  return {
    icon: "noKey",
    title: "No Claude API key",
    description: describeMissingKey({ canUpdate, isCloud }),
    action: canUpdate ? "Add API key" : "View",
    // A self-hosted voice server may carry a key the dashboard cannot see.
    needsAction: isCloud,
  };
}

function describeMissingKey({
  canUpdate,
  isCloud,
}: {
  canUpdate: boolean;
  isCloud: boolean;
}) {
  if (!canUpdate) return "An owner or admin can add one.";
  if (isCloud) return "Add one to run the voice assistant.";
  return "Add one, unless the voice server has its own.";
}
