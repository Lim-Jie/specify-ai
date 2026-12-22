import z from "zod";

export const GetAnthropicApiKeySchema = z.object({
  organizationId: z.string(),
});

export type GetAnthropicApiKeyInput = z.infer<typeof GetAnthropicApiKeySchema>;
