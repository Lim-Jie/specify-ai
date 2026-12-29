import {
  type ReportModels,
  ReportModelsSchema,
} from "@workspace/voice-protocol";

// The report of an older agent is kept until the agent starts again, and says
// less than a new one does.
const StoredReportSchema = ReportModelsSchema.partial();

/** What the voice agent said of its own sign-ins. */
export type AgentReport = Partial<ReportModels>;

export function readAgentReport(stored: unknown): AgentReport | null {
  return StoredReportSchema.safeParse(stored).data ?? null;
}
