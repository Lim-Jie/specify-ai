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
  updateSettings: adminProcedure
    .input(UpdateVoiceSettingsSchema)
    .mutation(({ input }) => updateVoiceSettings(input)),
});
