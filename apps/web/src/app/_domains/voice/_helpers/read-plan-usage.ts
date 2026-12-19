import { RecordUsageSchema } from "@workspace/voice-protocol";
import type { z } from "zod";

const PlanUsageSchema = RecordUsageSchema.shape.plan.unwrap();

/** The subscription's own limit, as Claude last reported it. */
export type PlanUsage = z.infer<typeof PlanUsageSchema>;
export type PlanWindow = PlanUsage["windows"][number];

/** The stored JSON, or null when nothing readable is stored. */
export function readPlanUsage(stored: unknown): PlanUsage | null {
  const parsed = PlanUsageSchema.safeParse(stored);
  return parsed.success ? parsed.data : null;
}
