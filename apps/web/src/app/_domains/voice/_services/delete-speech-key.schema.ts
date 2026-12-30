import z from "zod";

export const DeleteSpeechKeySchema = z.object({ organizationId: z.string() });

export type DeleteSpeechKeyInput = z.infer<typeof DeleteSpeechKeySchema>;
