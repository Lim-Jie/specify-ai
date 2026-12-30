import { getVoiceModels } from "@/app/_domains/voice/_services/get-voice-models";
import { adminProcedure, router } from "@/server/trpc/trpc";
import { getVoiceActivity } from "./_services/get-voice-activity";
import { getVoiceSettings } from "./_services/get-voice-settings";
import { getVoiceUsageOverview } from "./_services/get-voice-usage-overview";
import { GetVoiceUsageOverviewSchema } from "./_services/get-voice-usage-overview.schema";
import { updateVoiceSettings } from "./_services/update-voice-settings";
import { UpdateVoiceSettingsSchema } from "./_services/update-voice-settings.schema";

export const voiceRouter = router({
  getActivity: adminProcedure.query(() => getVoiceActivity()),
  getSettings: adminProcedure.query(() => getVoiceSettings()),
  getUsage: adminProcedure
    .input(GetVoiceUsageOverviewSchema)
    .query(({ input }) => getVoiceUsageOverview(input)),
  // Offered to the Organization the admin works in: each has its own Claude, and
  // the model set here is for Claude alone.
  listModels: adminProcedure.query(({ ctx }) => {
    const organizationId = ctx.session.session.activeOrganizationId;
    return organizationId
      ? getVoiceModels({ organizationId, isClaudeOnly: true })
      : null;
  }),
  updateSettings: adminProcedure
    .input(UpdateVoiceSettingsSchema)
    .mutation(({ input }) => updateVoiceSettings(input)),
});
