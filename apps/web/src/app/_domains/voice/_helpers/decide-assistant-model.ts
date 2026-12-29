import type { OfferedModel } from "@workspace/voice-protocol";
import type { AiConnectionRef } from "./ai-connection-ref";
import { getFallbackModel } from "./ai-providers";

/** More than that is a catalogue, which only the dashboard can search. */
const MOST_OFFERED = 40;

type AssistantModelFacts = {
  /** Null for the voice server's own key, which is one for Claude. */
  connection:
    | (AiConnectionRef & { stored: { model: string | null } | null })
    | null;
  /** Of the instance, set in Admin. */
  claudeModel: string;
};

/**
 * The model of the connection, or null while none was chosen for it: Claude's
 * is the instance's, and every other connection has one of its own.
 */
export function decideAssistantModel({
  connection,
  claudeModel,
}: AssistantModelFacts): string | null {
  if (!connection || connection.provider === "anthropic") return claudeModel;
  return connection.stored?.model ?? null;
}

/** For a connection without a model: the first of its list, or our own idea. */
export function getFirstModel(
  connection: AiConnectionRef,
  models: readonly OfferedModel[] | null,
): string {
  return models?.[0]?.id ?? getFallbackModel(connection.provider) ?? "";
}

/**
 * What a Reviewer can switch between. The default is a choice of the dashboard,
 * which holds whatever the provider lists.
 */
export function offerToReviewers(
  models: readonly OfferedModel[] | null,
  defaultModel: OfferedModel,
): OfferedModel[] {
  const listed = models?.find(({ id }) => id === defaultModel.id);
  if (!models || models.length > MOST_OFFERED) return [listed ?? defaultModel];
  return listed ? [...models] : [defaultModel, ...models];
}
