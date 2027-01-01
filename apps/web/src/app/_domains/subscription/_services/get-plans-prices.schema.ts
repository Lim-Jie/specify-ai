import { z } from "zod";

export const GetPlansPricesSchema = z.object({
  // One for each plan.
  planNames: z.array(z.string()).max(3),
});

export type GetPlansPricesInput = z.infer<typeof GetPlansPricesSchema>;
