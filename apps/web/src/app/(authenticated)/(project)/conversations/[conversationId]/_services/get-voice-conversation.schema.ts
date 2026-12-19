import z from "zod";

export const GetVoiceConversationSchema = z.object({
  conversationId: z.string(),
});

export type GetVoiceConversationInput = z.infer<
  typeof GetVoiceConversationSchema
>;
