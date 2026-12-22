import z from "zod";

export const GetClaudeSignInSchema = z.object({
  organizationId: z.string(),
});

export type GetClaudeSignInInput = z.infer<typeof GetClaudeSignInSchema>;
