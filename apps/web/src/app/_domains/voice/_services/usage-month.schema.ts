import z from "zod";

const MAX_MS = 32 * 24 * 60 * 60 * 1000;

/** A billing month to read usage of, whose days are listed one by one. */
export const UsageMonthSchema = z
  .object({
    from: z.date(),
    to: z.date(),
    /** Where the days of the chart begin and end. */
    timeZone: z.string(),
  })
  .refine(
    ({ from, to }) => from < to && to.getTime() - from.getTime() <= MAX_MS,
    "Choose a period of one month.",
  );
