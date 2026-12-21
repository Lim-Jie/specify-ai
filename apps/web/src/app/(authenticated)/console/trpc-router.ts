import { protectedProcedure, router } from "@/server/trpc/trpc";
import { getUsageOverview } from "./_services/get-usage-overview";
import { GetUsageOverviewSchema } from "./_services/get-usage-overview.schema";
import { getUsageSettings } from "./_services/get-usage-settings";
import { GetUsageSettingsSchema } from "./_services/get-usage-settings.schema";
import { updateUsageSettings } from "./_services/update-usage-settings";
import { UpdateUsageSettingsSchema } from "./_services/update-usage-settings.schema";

export const consoleRouter = router({
  getUsage: protectedProcedure
    .input(GetUsageOverviewSchema)
    .query(({ input, ctx }) =>
      getUsageOverview({ ...input, userId: ctx.session.user.id }),
    ),
  getSettings: protectedProcedure
    .input(GetUsageSettingsSchema)
    .query(({ input, ctx }) =>
      getUsageSettings({
        organizationId: input.organizationId,
        userId: ctx.session.user.id,
      }),
    ),
  updateSettings: protectedProcedure
    .input(UpdateUsageSettingsSchema)
    .mutation(({ input, ctx }) =>
      updateUsageSettings({ ...input, userId: ctx.session.user.id }),
    ),
});
