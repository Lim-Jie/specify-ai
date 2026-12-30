import z from "zod";

export const ListTicketReportersSchema = z.object({
  projectId: z.string(),
});

export type ListTicketReportersInput = z.infer<
  typeof ListTicketReportersSchema
>;
