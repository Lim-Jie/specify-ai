import { prisma } from "@workspace/db";
import { modelName, type VoiceModels } from "@workspace/voice-protocol";
import {
  decideAssistantModel,
  getFirstModel,
  offerToReviewers,
} from "../_helpers/decide-assistant-model";
import {
  VOICE_SETTINGS_DEFAULTS,
  VOICE_SETTINGS_ID,
} from "../_helpers/voice-settings-defaults";
import { getAgentReport } from "./get-agent-report";
import { getAiConnectionInUse } from "./get-ai-connection-in-use";
import { listConnectionModels } from "./list-connection-models";

type GetVoiceModelsInput = {
  organizationId: string;
  /** Claude's own, whatever is in use: its model is set for the instance. */
  isClaudeOnly?: boolean;
};

/**
 * The models the voice assistant of an Organization can run on, as offered to
 * the connection it has in use, and the one set on the dashboard.
 */
export async function getVoiceModels(
  { organizationId, isClaudeOnly }: GetVoiceModelsInput,
  db: typeof prisma = prisma,
): Promise<VoiceModels> {
  const [settings, report, connection] = await Promise.all([
    db.voiceSettings.findUnique({
      where: { id: VOICE_SETTINGS_ID },
      select: { model: true },
    }),
    getAgentReport(db),
    getAiConnectionInUse({ organizationId, isClaudeOnly }, db),
  ]);
  const models = await listConnectionModels(
    { organizationId, connection, report },
    db,
  );
  const claudeModel = settings?.model ?? VOICE_SETTINGS_DEFAULTS.model;
  const defaultModel =
    decideAssistantModel({ connection, claudeModel }) ??
    (connection ? getFirstModel(connection, models) : claudeModel);

  // A key that lists nothing we can use still works with its own model. A
  // sign-in that lists nothing is none.
  const isKey = connection?.kind === "api_key";
  const status = models?.length === 0 && !isKey ? "not_connected" : "ready";
  return {
    status: models ? status : "unavailable",
    models: offerToReviewers(models, {
      id: defaultModel,
      name: modelName(defaultModel),
    }),
    defaultModel,
  };
}

export type GetVoiceModelsOutput = Awaited<ReturnType<typeof getVoiceModels>>;
