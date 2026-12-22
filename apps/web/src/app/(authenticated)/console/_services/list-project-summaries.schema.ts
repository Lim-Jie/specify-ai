import z from "zod";

const MAX_MS = 32 * 24 * 60 * 60 * 1000;

export const ListProjectSummariesSchema = z
  .object({
    organizationId: z.string(),
    /** The billing month whose tokens and cost each Project shows. */
    from: z.date(),
    to: z.date(),
  })
  .refine(
    ({ from, to }) => from < to && to.getTime() - from.getTime() <= MAX_MS,
    "Choose a period of one month.",
  );

export type ListProjectSummariesInput = z.infer<
  typeof ListProjectSummariesSchema
>;
