import z from "zod";

import { SiteUrlSchema } from "@/app/_domains/project/_services/site-url.schema";

export const UpdateProjectSchema = z.object({
  projectId: z.string(),
  name: z.string().trim().min(1, "Name is required."),
  siteUrl: SiteUrlSchema,
  widgetEnabled: z.boolean(),
  voiceEnabled: z.boolean(),
});

export type UpdateProjectInput = z.infer<typeof UpdateProjectSchema>;
