import {
  BadRequestError,
  PreconditionFailedError,
} from "@/server/errors/domain-errors";
import { isLocalInstance } from "@/utils/environment/is-local-instance";
import { prisma } from "@workspace/db";
import type { OfferedModel } from "@workspace/voice-protocol";
import {
  type AiConnectionRef,
  formatConnectionRef,
} from "../_helpers/ai-connection-ref";
import { AI_PROVIDER_FACTS, pickStartModel } from "../_helpers/ai-providers";
import { describeKeyFailure } from "../_helpers/describe-key-failure";
import { aiKeyCipher, isAiKeyStorageConfigured } from "./ai-key-crypto";
import { type AiProviderKey, fetchProviderModels } from "./ai-provider-client";
import { requireAssistantManager } from "./require-assistant-manager";
import type { UpdateAiKeyInput } from "./update-ai-key.schema";

/**
 * Stores the Organization's key for a provider once the provider knows it, or
 * replaces the stored one. A new connection is put in use at once.
 */
export async function updateAiKey(
  {
    organizationId,
    provider,
    apiKey,
    baseUrl,
    model,
    userId,
  }: UpdateAiKeyInput & { userId: string },
  db: typeof prisma = prisma,
) {
  await requireAssistantManager({ organizationId, userId }, db);
  if (!isAiKeyStorageConfigured()) {
    throw new PreconditionFailedError(
      "Set VOICE_TOKEN_ENCRYPTION_KEY on this instance before you save a key.",
    );
  }
  // A server would be sent to addresses inside its own network.
  if (provider === "custom" && !isLocalInstance()) {
    throw new PreconditionFailedError(
      "An address of your own is only used when Specify runs on your own computer.",
    );
  }

  const key: AiProviderKey = {
    provider,
    apiKey: apiKey === "" ? null : apiKey,
    baseUrl: provider === "custom" ? baseUrl : null,
  };
  const models = await checkKey(key, model);

  const connection: AiConnectionRef = { kind: "api_key", provider };
  const where = {
    organizationId_kind_provider: { organizationId, ...connection },
  };
  const stored = await db.aiConnection.findUnique({
    where,
    select: { model: true },
  });
  const data = {
    ciphertext: key.apiKey === null ? null : aiKeyCipher.encrypt(key.apiKey),
    lastFour: key.apiKey?.slice(-4) ?? null,
    baseUrl: key.baseUrl,
    model: chooseModel({ provider, models, typed: model, stored }),
  };

  await db.$transaction(async (tx) => {
    await tx.aiConnection.upsert({
      where,
      create: { organizationId, ...connection, ...data },
      update: data,
      select: { organizationId: true },
    });
    if (stored) return;
    await tx.organization.update({
      where: { id: organizationId },
      data: { aiConnectionInUse: formatConnectionRef(connection) },
      select: { id: true },
    });
  });

  return { organizationId, provider, isNew: !stored };
}

/** What the key can use, as the provider lists it. */
async function checkKey(key: AiProviderKey, typedModel: string) {
  const answer = await fetchProviderModels(key, { isCheck: true });
  if (!answer.failure) return answer.models;

  const isOwnAddress = key.provider === "custom";
  // Not every address of one's own has a list, and then a name will do.
  if (isOwnAddress && answer.failure === "not_found" && typedModel) return [];
  const message = describeKeyFailure({
    failure: answer.failure,
    company: AI_PROVIDER_FACTS[key.provider].company,
    isOwnAddress,
  });
  throw answer.failure === "no_answer"
    ? new PreconditionFailedError(message)
    : new BadRequestError(message);
}

type ChooseModelInput = {
  provider: AiProviderKey["provider"];
  models: OfferedModel[];
  typed: string;
  stored: { model: string | null } | null;
};

function chooseModel({ provider, models, typed, stored }: ChooseModelInput) {
  // Claude's model is the instance's, set in Admin.
  if (provider === "anthropic") return null;
  if (provider === "custom" && typed) return typed;
  // Another key of the same provider goes on with the model picked before.
  if (models.some(({ id }) => id === stored?.model)) {
    return stored?.model ?? null;
  }
  const model = pickStartModel(provider, models);
  if (model) return model;
  throw new BadRequestError(
    provider === "custom"
      ? "This address lists no models. Enter the name of the one to use."
      : "The key works, but it can use no model that the assistant can talk with.",
  );
}
