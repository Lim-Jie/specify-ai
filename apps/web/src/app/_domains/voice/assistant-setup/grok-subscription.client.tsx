"use client";

import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { GrokIcon } from "@workspace/ui/components/icons/grok-icon";
import type { ReactNode } from "react";
import type { GetSubscriptionStatesOutput } from "../_services/get-subscription-states";
import type { ProgramSignIn } from "../_types/program-sign-in";
import type { AssistantSetupProps } from "./assistant-setup-loader.client";
import {
  RemoveConnectionButton,
  UseConnectionButton,
} from "./connection-buttons.client";
import { ConnectionRow } from "./connection-row";
import { ModelPicker } from "./model-picker.client";
import { SignInFix, TerminalCommand } from "./sign-in-fix.client";
import { useAssistantSetup } from "./use-assistant-setup";
import { useGrokStatus } from "./use-grok-status";

const CONNECTION = { kind: "subscription", provider: "xai" } as const;
const INSTALL_URL = "https://docs.x.ai/build/overview";

type GrokSubscriptionProps = AssistantSetupProps & {
  grok: GetSubscriptionStatesOutput["grok"];
};

/**
 * The sign-in of xAI's own `grok` program on this computer. The row is there at
 * once, and what the program says follows.
 */
export function GrokSubscription({
  organization,
  setup,
  grok,
}: GrokSubscriptionProps) {
  const grokQuery = useGrokStatus(organization.id);
  const row = { organization, setup, grok };

  return matchQueryStatus(grokQuery, {
    Loading: (
      <GrokRow
        {...row}
        description="Looking for the Grok program on this computer."
      />
    ),
    Errored: (error) => (
      <GrokRow {...row} description={getErrorMessage(error)} />
    ),
    Empty: <GrokRow {...row} description="The Grok program is unavailable." />,
    Success: ({ data: { signIn } }) => (
      <GrokRow {...row} signIn={signIn} description={describeSignIn(signIn)}>
        {!signIn?.isSignedIn && (
          <SignInFix query={grokQuery}>
            {signIn ? <SignInStep /> : <InstallSteps />}
          </SignInFix>
        )}
      </GrokRow>
    ),
  });
}

type GrokRowProps = GrokSubscriptionProps & {
  /** Null, too, until the program has said it. */
  signIn?: ProgramSignIn | null;
  description: string;
  children?: ReactNode;
};

function GrokRow({
  organization,
  setup,
  grok,
  signIn = null,
  description,
  children,
}: GrokRowProps) {
  const { isConnected, isRefused, hasModels, model } = grok;
  const { canUpdate } = setup;
  const isReady = signIn?.isSignedIn === true && grok.isReady;
  const isInUse = grok.isInUse && isReady;

  return (
    <ConnectionRow
      icon={<GrokIcon />}
      title="Grok"
      plan={signIn?.plan}
      isInUse={isInUse}
      description={description}
      actions={
        canUpdate && (
          <>
            {isReady && !isInUse && (
              <UseConnectionButton
                organizationId={organization.id}
                connection={CONNECTION}
              />
            )}
            {isConnected && (
              <RemoveConnectionButton
                organization={organization}
                setup={setup}
                connection={CONNECTION}
                leaves="The Grok program stays signed in, and you can use it again at any time."
              />
            )}
          </>
        )
      }
    >
      {children}
      {signIn?.isSignedIn && isRefused && <RefusedAlert />}
      {signIn?.isSignedIn && !isRefused && !hasModels && <ModelsAwaited />}
      {isConnected && isReady && canUpdate && (
        <ModelPicker
          organizationId={organization.id}
          connection={CONNECTION}
          model={model}
        />
      )}
    </ConnectionRow>
  );
}

function SignInStep() {
  return (
    <>
      Run this in a terminal, then check again:{" "}
      <TerminalCommand>grok login</TerminalCommand>
    </>
  );
}

function InstallSteps() {
  return (
    <>
      Install{" "}
      <a
        href={INSTALL_URL}
        target="_blank"
        rel="noreferrer"
        className="underline underline-offset-4 hover:text-foreground"
      >
        xAI&apos;s Grok program
      </a>{" "}
      on macOS or Linux, run this in a terminal, then check again:{" "}
      <TerminalCommand>grok login</TerminalCommand>
    </>
  );
}

/** The voice agent looks for a new sign-in every five minutes. */
function ModelsAwaited() {
  const { setupQuery } = useAssistantSetup();
  return (
    <SignInFix query={setupQuery}>
      Its models can take up to five minutes to appear after{" "}
      <code className="font-mono">grok login</code>. You can use it then.
    </SignInFix>
  );
}

function RefusedAlert() {
  return (
    <Alert>
      <AlertTitle className="line-clamp-none">
        This version of the Grok program could not be verified
      </AlertTitle>
      <AlertDescription>
        Use an xAI API key or another AI provider. After an update of the
        program, it is checked again within five minutes.
      </AlertDescription>
    </Alert>
  );
}

function describeSignIn(signIn: ProgramSignIn | null) {
  if (!signIn) return "The Grok program was not found on this computer.";
  return signIn.isSignedIn
    ? "Signed in with the Grok program on this computer. Specify never sees the sign-in."
    : "The Grok program is signed out on this computer.";
}
