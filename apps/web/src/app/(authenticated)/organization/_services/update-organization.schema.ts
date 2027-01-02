import z from "zod";

export const UpdateOrganizationSchema = z.object({
  organizationId: z.string(),
  name: z.string().trim().min(1, "Name is required."),
});

export type UpdateOrganizationInput = z.infer<typeof UpdateOrganizationSchema>;
