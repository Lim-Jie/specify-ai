import { prisma } from "@workspace/db";
import {
  modelName,
  type OfferedModel,
  ReportModelsSchema,
  type VoiceModels,
} from "@workspace/voice-protocol";
import {
  VOICE_SETTINGS_DEFAULTS,
  VOICE_SETTINGS_ID,
} from "../_helpers/voice-settings-defaults";
import { getClaudeSignIn } from "./get-claude-sign-in";
import { listApiKeyModels } from "./list-api-key-models";

/**
 * The models the voice assistant of an Organization can run on, as offered to
 * what it signs in to Claude with, and the one set on the dashboard.
 */
export async function getVoiceModels(
  { organizationId }: { organizationId: string },
  db: Pick<
    typeof prisma,
    "anthropicApiKey" | "organization" | "voiceSettings"
  > = prisma,
): Promise<VoiceModels> {
  const [settings, apiKey, signIn] = await Promise.all([
    db.voiceSettings.findUnique({
      where: { id: VOICE_SETTINGS_ID },
      select: { model: true, agentModels: true },
    }),
    db.anthropicApiKey.findUnique({
      where: { organizationId },
      select: { ciphertext: true },
    }),
    getClaudeSignIn({ organizationId }, db),
  ]);
  const defaultModel = settings?.model ?? VOICE_SETTINGS_DEFAULTS.model;

  if (apiKey) {
    const { ciphertext } = apiKey;
    const models = await listApiKeyModels({ organizationId, ciphertext });
    return {
      status: models ? "ready" : "unavailable",
      models: withDefault(models, defaultModel),
      defaultModel,
    };
  }

  const report = ReportModelsSchema.safeParse(settings?.agentModels).data;
  const models = report?.[signIn === "subscription" ? signIn : "server"];
  // The agent reports an empty list for a sign-in it does not have.
  const status = models?.length === 0 ? "not_connected" : "ready";
  return {
    status: models ? status : "unavailable",
    models: withDefault(models, defaultModel),
    defaultModel,
  };
}

/** The default is an admin's choice, which holds whatever Claude lists. */
function withDefault(
  models: OfferedModel[] | null | undefined,
  defaultModel: string,
): OfferedModel[] {
  if (models?.some(({ id }) => id === defaultModel)) return models;
  const name = modelName(defaultModel);
  return [{ id: defaultModel, name }, ...(models ?? [])];
}

export type GetVoiceModelsOutput = Awaited<ReturnType<typeof getVoiceModels>>;
