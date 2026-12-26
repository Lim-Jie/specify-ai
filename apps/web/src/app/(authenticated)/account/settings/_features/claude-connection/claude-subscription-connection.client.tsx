"use client";

import { InfoTipInline } from "./info-tip-inline";
import { PlanUsageWindows } from "@/app/_domains/voice/usage/plan-usage-windows";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { CopyableText } from "@workspace/ui/components/copyable-text";
import { ClaudeCodeIcon } from "@workspace/ui/components/icons/claude-code-icon";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@workspace/ui/components/item";
import { Separator } from "@workspace/ui/components/separator";
import { Spinner } from "@workspace/ui/components/spinner";
import { RefreshCw } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { GetClaudeConnectionOutput } from "../../_services/get-claude-connection";
import { ApiKeyDialog } from "./api-key-dialog.client";
import { RemoveClaudeSubscriptionButton } from "./claude-subscription-buttons.client";

type Subscription = Extract<
  NonNullable<GetClaudeConnectionOutput["claudeSubscription"]>,
  { isRemoved: false }
>;

type ClaudeSubscriptionConnectionProps = {
  organizationId: string;
  organizationName: string;
  connection: GetClaudeConnectionOutput;
  subscription: Subscription;
  isChecking: boolean;
  onCheckAgain: () => void;
};

/** The Claude Code sign-in of this computer, used while no key is saved. */
export function ClaudeSubscriptionConnection({
  organizationId,
  organizationName,
  connection: { canUpdate, canStore },
  subscription: { status, planUsage, planUsageAt },
  isChecking,
  onCheckAgain,
}: ClaudeSubscriptionConnectionProps) {
  const checkAgain = (
    <Button
      variant="ghost"
      size="sm"
      onClick={onCheckAgain}
      disabled={isChecking}
    >
      {isChecking ? <Spinner /> : <RefreshCw />}
      Check again
    </Button>
  );

  return (
    <div className="flex flex-col gap-4">
      <Item className="items-start p-0">
        <ItemMedia variant="icon">
          <ClaudeCodeIcon />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>
            Claude subscription
            {status?.isSignedIn && status.plan && (
              <Badge variant="secondary">{status.plan}</Badge>
            )}
          </ItemTitle>
          <ItemDescription className="line-clamp-none">
            {describeSignIn(status)}
            {status?.isSignedIn && (
              <InfoTipInline label="How this sign-in is used">
                Used while no API key is saved here, and only while Specify runs
                on this computer. Under Anthropic&apos;s terms, a subscription
                is for your own use: never for other people or a public site.
                Specify never sees the sign-in.
              </InfoTipInline>
            )}
          </ItemDescription>
        </ItemContent>
        {canUpdate && (
          <ItemActions>
            <RemoveClaudeSubscriptionButton
              organizationId={organizationId}
              organizationName={organizationName}
            />
          </ItemActions>
        )}
      </Item>

      {!status && (
        <Fix action={checkAgain}>
          Set it up with the{" "}
          <Link
            href="/settings/developers/local"
            className="underline underline-offset-4 hover:text-foreground"
          >
            Local guide
          </Link>
          , then check again.
        </Fix>
      )}

      {status && !status.isSignedIn && (
        <Fix action={checkAgain}>
          Run{" "}
          <CopyableText>
            <code className="font-mono text-foreground">claude auth login</code>
          </CopyableText>{" "}
          in a terminal, then check again.
        </Fix>
      )}

      {status?.isSignedIn && (
        <>
          <Separator />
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
      )}

      {canUpdate && canStore && (
        <>
          <Separator />
          <ApiKeyDialog
            organizationId={organizationId}
            organizationName={organizationName}
            replaces="subscription"
            trigger={
              <Button variant="link" size="sm" className="w-fit px-0">
                Use an API key instead
              </Button>
            }
          />
        </>
      )}
    </div>
  );
}

type FixProps = {
  action: ReactNode;
  children: ReactNode;
};

function Fix({ action, children }: FixProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-muted-foreground">{children}</p>
      {action}
    </div>
  );
}

function describeSignIn(status: Subscription["status"]) {
  if (!status) return "Claude Code was not found on this computer.";
  if (status.isSignedIn) return "Signed in with Claude Code on this computer.";
  return "Claude Code is signed out on this computer.";
}

// The window at or over its limit decides when answers resume.
function describeReset(
  windows: NonNullable<Subscription["planUsage"]>["windows"],
) {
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
