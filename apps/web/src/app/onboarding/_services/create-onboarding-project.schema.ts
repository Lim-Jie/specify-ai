import z from "zod";

import { SiteUrlSchema } from "@/app/_domains/project/_services/site-url.schema";

export const CreateOnboardingProjectSchema = z.object({
  name: z.string().trim().min(1, "Name is required."),
  siteUrl: SiteUrlSchema,
});

export type CreateOnboardingProjectInput = z.infer<
  typeof CreateOnboardingProjectSchema
>;
