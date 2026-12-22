import z from "zod";

import { DomainSchema } from "@/app/_domains/project/_services/domain.schema";

export const CreateProjectSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  // Can wait for Settings: localhost works without one.
  domain: z
    .string()
    .trim()
    .transform((domain) => domain || "localhost")
    .pipe(DomainSchema),
});

export type CreateProjectInput = z.infer<typeof CreateProjectSchema>;
