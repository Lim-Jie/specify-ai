import z from "zod";

export const DeleteAnthropicApiKeySchema = z.object({
  organizationId: z.string(),
});

export type DeleteAnthropicApiKeyInput = z.infer<
  typeof DeleteAnthropicApiKeySchema
>;
