import {
  AiProviderSchema,
  ModelIdSchema,
  SubscriptionProviderSchema,
} from "@workspace/voice-protocol";
import z from "zod";

/** One connection of an Organization: a key for a provider, or a plan. */
export const AiConnectionRefSchema = z.discriminatedUnion("kind", [
  z.object({
    organizationId: z.string(),
    kind: z.literal("api_key"),
    provider: AiProviderSchema,
  }),
  z.object({
    organizationId: z.string(),
    kind: z.literal("subscription"),
    provider: SubscriptionProviderSchema,
  }),
]);
export type AiConnectionRefInput = z.infer<typeof AiConnectionRefSchema>;

export const UpdateAiModelSchema = z.object({
  connection: AiConnectionRefSchema,
  model: ModelIdSchema,
});
export type UpdateAiModelInput = z.infer<typeof UpdateAiModelSchema>;
