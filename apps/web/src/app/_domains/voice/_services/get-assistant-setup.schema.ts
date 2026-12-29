import z from "zod";

export const GetAssistantSetupSchema = z.object({
  organizationId: z.string(),
});

export type GetAssistantSetupInput = z.infer<typeof GetAssistantSetupSchema>;
