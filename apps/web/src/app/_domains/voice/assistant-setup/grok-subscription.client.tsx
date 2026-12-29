"use client";

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { GrokIcon } from "@workspace/ui/components/icons/grok-icon";
import type { GetSubscriptionStatesOutput } from "../_services/get-subscription-states";
import type { AssistantSetupProps } from "./assistant-setup-loader.client";
import {
  RemoveConnectionButton,
  UseConnectionButton,
} from "./connection-buttons.client";
import { ConnectionRow } from "./connection-row";
import { ModelPicker } from "./model-picker.client";
import { SignInFix, TerminalCommand } from "./sign-in-fix.client";

const CONNECTION = { kind: "subscription", provider: "xai" } as const;
const INSTALL_URL = "https://docs.x.ai/build/overview";

type Grok = GetSubscriptionStatesOutput["grok"];

type GrokSubscriptionProps = AssistantSetupProps & {
  grok: Grok;
};

/** The sign-in of xAI's own `grok` program on this computer. */
export function GrokSubscription({
  organization,
  setup,
  grok,
}: GrokSubscriptionProps) {
  const { signIn, isReady, isConnected, isRefused, model } = grok;
  const isInUse = grok.isInUse && isReady;
  const { canUpdate } = setup;

  return (
    <ConnectionRow
      icon={<GrokIcon />}
      title="Grok"
      plan={signIn?.isSignedIn ? signIn.plan : null}
      isInUse={isInUse}
      description={describeSignIn(signIn)}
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
                leaves="The grok program stays signed in, and you can use it again at any time."
              />
            )}
          </>
        )
      }
    >
      {!signIn && (
        <SignInFix>
          Install it from{" "}
          <a
            href={INSTALL_URL}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-4 hover:text-foreground"
          >
            xAI
          </a>
          , sign in with it, then check again.
        </SignInFix>
      )}
      {signIn && !signIn.isSignedIn && (
        <SignInFix>
          Run <TerminalCommand>grok login</TerminalCommand> in a terminal, then
          check again.
        </SignInFix>
      )}
      {signIn?.isSignedIn && isRefused && (
        <Alert>
          <AlertTitle>This version could not be verified</AlertTitle>
          <AlertDescription>
            The voice assistant uses the grok program only once it has checked
            that it is held to the assistant&apos;s own tools. Update the
            program, or connect Grok with an xAI API key.
          </AlertDescription>
        </Alert>
      )}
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

function describeSignIn(signIn: Grok["signIn"]) {
  if (!signIn) return "The grok program was not found on this computer.";
  return signIn.isSignedIn
    ? "Signed in with the grok program on this computer. Specify never sees the sign-in."
    : "The grok program is signed out on this computer.";
}
