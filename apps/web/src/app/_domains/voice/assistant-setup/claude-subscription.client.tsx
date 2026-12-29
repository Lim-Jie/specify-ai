"use client";

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { ClaudeCodeIcon } from "@workspace/ui/components/icons/claude-code-icon";
import Link from "next/link";
import type { GetSubscriptionStatesOutput } from "../_services/get-subscription-states";
import { PlanUsageWindows } from "../usage/plan-usage-windows";
import type { AssistantSetupProps } from "./assistant-setup-loader.client";
import {
  RemoveConnectionButton,
  UseConnectionButton,
} from "./connection-buttons.client";
import { ConnectionRow } from "./connection-row";
import { SignInFix, TerminalCommand } from "./sign-in-fix.client";
import { useAssistantSetup } from "./use-assistant-setup";

const CONNECTION = { kind: "subscription", provider: "anthropic" } as const;

type Claude = GetSubscriptionStatesOutput["claude"];

type ClaudeSubscriptionProps = AssistantSetupProps & {
  claude: Claude;
};

/** The Claude Code sign-in of this computer. */
export function ClaudeSubscription({
  organization,
  setup,
  claude,
}: ClaudeSubscriptionProps) {
  const { signIn, isReady, isRemoved } = claude;
  const isInUse = claude.isInUse && isReady;

  return (
    <ConnectionRow
      icon={<ClaudeCodeIcon />}
      title="Claude"
      plan={isReady ? signIn?.plan : null}
      isInUse={isInUse}
      description={describeSignIn(signIn)}
      actions={
        setup.canUpdate &&
        isReady && (
          <>
            {!isInUse && (
              <UseConnectionButton
                organizationId={organization.id}
                connection={CONNECTION}
              />
            )}
            {!isRemoved && (
              <RemoveConnectionButton
                organization={organization}
                setup={setup}
                connection={CONNECTION}
                leaves="Claude Code stays signed in, and you can use it again at any time."
              />
            )}
          </>
        )
      }
    >
      {!isReady && <ClaudeFix signIn={signIn} />}
      {isInUse && <ClaudePlanUsage claude={claude} />}
    </ConnectionRow>
  );
}

function describeSignIn(signIn: Claude["signIn"]) {
  if (!signIn) return "Claude Code was not found on this computer.";
  return signIn.isSignedIn
    ? "Signed in with Claude Code on this computer. Specify never sees the sign-in."
    : "Claude Code is signed out on this computer.";
}

type ClaudeFixProps = {
  signIn: Claude["signIn"];
};

function ClaudeFix({ signIn }: ClaudeFixProps) {
  const { setupQuery } = useAssistantSetup();
  if (signIn) {
    return (
      <SignInFix query={setupQuery}>
        Run this in a terminal, then check again:{" "}
        <TerminalCommand>claude auth login</TerminalCommand>
      </SignInFix>
    );
  }
  return (
    <SignInFix query={setupQuery}>
      Set it up with the{" "}
      <Link
        href="/settings/developers/local"
        className="underline underline-offset-4 hover:text-foreground"
      >
        Local guide
      </Link>
      , then check again.
    </SignInFix>
  );
}

type ClaudePlanUsageProps = {
  claude: Claude;
};

function ClaudePlanUsage({
  claude: { planUsage, planUsageAt },
}: ClaudePlanUsageProps) {
  return (
    <>
      {planUsage?.status === "rejected" && (
        <Alert variant="destructive">
          <AlertTitle>Claude subscription limit reached</AlertTitle>
          <AlertDescription>
            The voice assistant cannot answer until{" "}
            {describeReset(planUsage.windows)}.
          </AlertDescription>
        </Alert>
      )}
      {planUsage && planUsage.windows.length > 0 ? (
        <PlanUsageWindows planUsage={planUsage} reportedAt={planUsageAt} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Usage appears after the voice assistant&apos;s first answer.
        </p>
      )}
    </>
  );
}

// The window at or over its limit decides when answers resume.
function describeReset(windows: NonNullable<Claude["planUsage"]>["windows"]) {
  const full = windows.find(
    (window) => window.utilization >= 1 && window.resetsAt,
  );
  if (!full?.resetsAt) return "the limit resets";

  return new Date(full.resetsAt).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
