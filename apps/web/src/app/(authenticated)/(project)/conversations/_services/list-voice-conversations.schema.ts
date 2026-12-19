import z from "zod";

export const ListVoiceConversationsSchema = z.object({
  projectId: z.string(),
  limit: z.number().int().min(1).max(1000),
});

export type ListVoiceConversationsInput = z.infer<
  typeof ListVoiceConversationsSchema
>;
