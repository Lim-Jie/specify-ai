import { z } from "zod";

export const ListSlackChannelsSchema = z.object({
  projectId: z.string(),
});

export type ListSlackChannelsInput = z.infer<typeof ListSlackChannelsSchema>;
