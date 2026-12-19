import z from "zod";

export const GetProjectActivitySchema = z.object({
  projectId: z.string(),
});

export type GetProjectActivityInput = z.infer<typeof GetProjectActivitySchema>;
