"use client";

import { PlanUsageWindows } from "@/app/_domains/voice/usage/plan-usage-windows";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import { Separator } from "@workspace/ui/components/separator";
import { Skeleton } from "@workspace/ui/components/skeleton";
import Link from "next/link";
import type { GetClaudeSignInOutput } from "../../_services/get-claude-sign-in";

type ClaudeSignInCardProps = {
  organizationId: string;
};

export function ClaudeSignInCard({ organizationId }: ClaudeSignInCardProps) {
  const trpc = useTRPC();
  const signInQuery = useQuery(
    trpc.authenticated.console.getClaudeSignIn.queryOptions({
      organizationId,
    }),
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Claude Code sign-in</CardTitle>
        <CardDescription>
          On this computer, the voice assistant can run on your Claude plan
          through Claude Code, unless an API key is saved here or set on the
          voice server. Specify never sees the sign-in.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {matchQueryStatus(signInQuery, {
          Loading: <Skeleton className="h-10 w-full" />,
          Errored: (error) => (
            <Alert variant="destructive">
              <AlertTitle>Failed to check the sign-in</AlertTitle>
              <AlertDescription>{getErrorMessage(error)}</AlertDescription>
            </Alert>
          ),
          Empty: (
            <p className="text-sm text-muted-foreground">
              The sign-in is unavailable.
            </p>
          ),
          Success: ({ data }) => <ClaudeSignInDetails details={data} />,
        })}
      </CardContent>
    </Card>
  );
}

type ClaudeSignInDetailsProps = {
  details: GetClaudeSignInOutput;
};

function ClaudeSignInDetails({
  details: { status, isInUse, planUsage, planUsageAt },
}: ClaudeSignInDetailsProps) {
  if (!status) {
    return (
      <Summary title="Claude Code not found">
        Install it and sign in as the{" "}
        <Link href="/developers/local" className="underline underline-offset-4">
          Local guide
        </Link>{" "}
        shows, then reload this page.
      </Summary>
    );
  }

  if (!status.isSignedIn) {
    return (
      <Summary title="Not signed in">
        Run <code className="font-mono">claude auth login</code> in a terminal
        on this computer, then reload this page.
      </Summary>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Summary
        title={status.plan ? `Signed in, ${status.plan} plan` : "Signed in"}
      >
        {isInUse
          ? "The voice assistant runs on this sign-in."
          : "Not in use while this organization has an API key saved."}
      </Summary>
      {isInUse && (
        <>
          <Separator />
          <div className="flex flex-col gap-4">
            <span className="text-sm font-medium">Plan usage</span>
            {planUsage && planUsage.windows.length > 0 ? (
              <PlanUsageWindows
                planUsage={planUsage}
                reportedAt={planUsageAt}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                Nothing reported yet. This fills in after the assistant&apos;s
                first turn.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}

type SummaryProps = {
  title: string;
  children: React.ReactNode;
};

function Summary({ title, children }: SummaryProps) {
  return (
    <div className="flex flex-col gap-1">
      <span className="font-medium">{title}</span>
      <span className="text-sm text-muted-foreground">{children}</span>
    </div>
  );
}
