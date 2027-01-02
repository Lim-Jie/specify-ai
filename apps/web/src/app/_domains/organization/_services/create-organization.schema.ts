import z from "zod";

export const CreateOrganizationSchema = z.object({
  name: z.string().trim().min(1, "Name is required."),
});

export type CreateOrganizationInput = z.infer<typeof CreateOrganizationSchema>;
