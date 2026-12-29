import { z } from "zod";

export const SendSlackTestMessageSchema = z.object({
  projectId: z.string(),
});

export type SendSlackTestMessageInput = z.infer<
  typeof SendSlackTestMessageSchema
>;
