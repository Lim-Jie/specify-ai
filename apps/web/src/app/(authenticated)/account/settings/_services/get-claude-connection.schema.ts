import z from "zod";

export const GetClaudeConnectionSchema = z.object({
  organizationId: z.string(),
});

export type GetClaudeConnectionInput = z.infer<
  typeof GetClaudeConnectionSchema
>;
