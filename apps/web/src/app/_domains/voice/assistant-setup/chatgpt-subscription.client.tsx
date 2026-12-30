"use client";

import { Alert, AlertDescription } from "@workspace/ui/components/alert";
import { OpenAiIcon } from "@workspace/ui/components/icons/openai-icon";
import { useSearchParams } from "next/navigation";
import {
  CHATGPT_RETURN_PARAM,
  describeChatGptReturn,
} from "../_helpers/chatgpt-return";
import type { GetSubscriptionStatesOutput } from "../_services/get-subscription-states";
import type { AssistantSetupProps } from "./assistant-setup-loader.client";
import { ChatGptPlanNote } from "./chatgpt-plan-note";
import { ChatGptSignInButton } from "./chatgpt-sign-in-button.client";
import {
  RemoveConnectionButton,
  UseConnectionButton,
} from "./connection-buttons.client";
import { ConnectionRow } from "./connection-row";
import { KeyStorageOffAlert } from "./key-storage-off-alert";
import { ModelPicker } from "./model-picker.client";

const CONNECTION = { kind: "subscription", provider: "openai" } as const;

type ChatGpt = GetSubscriptionStatesOutput["chatGpt"];

type ChatGptSubscriptionProps = AssistantSetupProps & {
  chatGpt: ChatGpt;
};

/** A sign-in with ChatGPT, which Specify itself keeps. */
export function ChatGptSubscription({
  organization,
  setup,
  chatGpt,
}: ChatGptSubscriptionProps) {
  const { status, isReady, isInUse, model, hasAccount } = chatGpt;
  const { canUpdate, canStore } = setup;

  return (
    <ConnectionRow
      icon={<OpenAiIcon />}
      title="ChatGPT"
      isInUse={isInUse && isReady}
      description={describeSignIn(chatGpt)}
      actions={
        canUpdate &&
        status !== "signed_out" && (
          <>
            {isReady && !isInUse && (
              <UseConnectionButton
                organizationId={organization.id}
                connection={CONNECTION}
              />
            )}
            <RemoveConnectionButton
              organization={organization}
              setup={setup}
              connection={CONNECTION}
              leaves="Specify is signed out of ChatGPT, and you can sign in again at any time."
            />
          </>
        )
      }
    >
      <ReturnNotice />
      {isReady && isInUse && <ChatGptPlanNote />}
      {isReady && canUpdate && (
        <ModelPicker
          organizationId={organization.id}
          connection={CONNECTION}
          model={model}
        />
      )}
      {!isReady &&
        canUpdate &&
        (canStore ? (
          <ChatGptSignInButton
            organizationId={organization.id}
            hasAccount={hasAccount}
          />
        ) : (
          <KeyStorageOffAlert />
        ))}
    </ConnectionRow>
  );
}

/** How the last sign-in ended, when it changed nothing. */
function ReturnNotice() {
  const notice = describeChatGptReturn(
    useSearchParams().get(CHATGPT_RETURN_PARAM),
  );
  if (!notice) return null;

  return (
    <Alert>
      <AlertDescription>{notice}</AlertDescription>
    </Alert>
  );
}

function describeSignIn({ status, email }: ChatGpt) {
  const account = email ? ` as ${email}` : "";
  if (status === "connected") return `Signed in${account}.`;
  if (status === "ended") return "The sign-in has ended. Sign in again.";
  if (status === "no_plan") {
    return `Signed in${account}, but the use of your plan was not allowed. Continue, and allow it.`;
  }
  return "Complete eligible AI requests with usage included in your ChatGPT plan or credits balance.";
}
