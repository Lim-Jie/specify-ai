import z from "zod";

import { LOCAL_SITE_URL } from "@/app/_domains/project/_helpers/normalize-site-url";
import { SiteUrlSchema } from "@/app/_domains/project/_services/site-url.schema";

export const CreateProjectSchema = z.object({
  name: z.string().trim().min(1, "Name is required."),
  // Can wait for Settings: localhost works without one.
  siteUrl: z
    .string()
    .trim()
    .transform((siteUrl) => siteUrl || LOCAL_SITE_URL)
    .pipe(SiteUrlSchema),
});

export type CreateProjectInput = z.infer<typeof CreateProjectSchema>;
