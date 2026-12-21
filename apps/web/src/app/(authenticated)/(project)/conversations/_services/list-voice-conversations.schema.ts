import z from "zod";

export const ListVoiceConversationsSchema = z.object({
  projectId: z.string(),
  /** Null for the conversations of everyone. */
  reviewerId: z.string().nullable(),
  limit: z.number().int().min(1).max(1000),
});

export type ListVoiceConversationsInput = z.infer<
  typeof ListVoiceConversationsSchema
>;
