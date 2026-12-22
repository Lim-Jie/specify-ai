import { protectedProcedure, router } from "@/server/trpc/trpc";
import { deleteAnthropicApiKey } from "./_services/delete-anthropic-api-key";
import { DeleteAnthropicApiKeySchema } from "./_services/delete-anthropic-api-key.schema";
import { getAnthropicApiKey } from "./_services/get-anthropic-api-key";
import { GetAnthropicApiKeySchema } from "./_services/get-anthropic-api-key.schema";
import { getClaudeSignIn } from "./_services/get-claude-sign-in";
import { GetClaudeSignInSchema } from "./_services/get-claude-sign-in.schema";
import { getUsageLimits } from "./_services/get-usage-limits";
import { GetUsageLimitsSchema } from "./_services/get-usage-limits.schema";
import { getUsageOverview } from "./_services/get-usage-overview";
import { GetUsageOverviewSchema } from "./_services/get-usage-overview.schema";
import { getUsageSettings } from "./_services/get-usage-settings";
import { GetUsageSettingsSchema } from "./_services/get-usage-settings.schema";
import { updateAnthropicApiKey } from "./_services/update-anthropic-api-key";
import { UpdateAnthropicApiKeySchema } from "./_services/update-anthropic-api-key.schema";
import { updateUsageLimits } from "./_services/update-usage-limits";
import { UpdateUsageLimitsSchema } from "./_services/update-usage-limits.schema";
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
  getLimits: protectedProcedure
    .input(GetUsageLimitsSchema)
    .query(({ input, ctx }) =>
      getUsageLimits({ ...input, userId: ctx.session.user.id }),
    ),
  updateLimits: protectedProcedure
    .input(UpdateUsageLimitsSchema)
    .mutation(({ input, ctx }) =>
      updateUsageLimits({ ...input, userId: ctx.session.user.id }),
    ),
  getAnthropicApiKey: protectedProcedure
    .input(GetAnthropicApiKeySchema)
    .query(({ input, ctx }) =>
      getAnthropicApiKey({ ...input, userId: ctx.session.user.id }),
    ),
  updateAnthropicApiKey: protectedProcedure
    .input(UpdateAnthropicApiKeySchema)
    .mutation(({ input, ctx }) =>
      updateAnthropicApiKey({ ...input, userId: ctx.session.user.id }),
    ),
  getClaudeSignIn: protectedProcedure
    .input(GetClaudeSignInSchema)
    .query(({ input, ctx }) =>
      getClaudeSignIn({ ...input, userId: ctx.session.user.id }),
    ),
  deleteAnthropicApiKey: protectedProcedure
    .input(DeleteAnthropicApiKeySchema)
    .mutation(({ input, ctx }) =>
      deleteAnthropicApiKey({ ...input, userId: ctx.session.user.id }),
    ),
});
