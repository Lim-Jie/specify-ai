import { getOrganizationSubscription } from "@/app/_domains/subscription/_services/get-organization-subscription";
import { protectedProcedure, router } from "@/server/trpc/trpc";
import { headers } from "next/headers";
import { createBillingPortal } from "./billing/_services/create-billing-portal";
import { getSubscriptionStatus } from "./billing/_services/get-subscription-status";
import { listPastInvoices } from "./billing/_services/list-past-invoices";
import { deleteAccount } from "./settings/_services/delete-account";
import { DeleteAccountSchema } from "./settings/_services/delete-account.schema";
import { deleteAnthropicApiKey } from "./settings/_services/delete-anthropic-api-key";
import { DeleteAnthropicApiKeySchema } from "./settings/_services/delete-anthropic-api-key.schema";
import { getClaudeConnection } from "./settings/_services/get-claude-connection";
import { GetClaudeConnectionSchema } from "./settings/_services/get-claude-connection.schema";
import { getCurrentEmail } from "./settings/_services/get-current-email";
import { getProfile } from "./settings/_services/get-profile";
import { updateAnthropicApiKey } from "./settings/_services/update-anthropic-api-key";
import { UpdateAnthropicApiKeySchema } from "./settings/_services/update-anthropic-api-key.schema";
import { updateAvatar } from "./settings/_services/update-avatar";
import { updateClaudeSubscription } from "./settings/_services/update-claude-subscription";
import { UpdateClaudeSubscriptionSchema } from "./settings/_services/update-claude-subscription.schema";
import { updatePassword } from "./settings/_services/update-password";
import { UpdatePasswordSchema } from "./settings/_services/update-password.schema";
import { updateProfile } from "./settings/_services/update-profile";
import { UpdateProfileSchema } from "./settings/_services/update-profile.schema";

export const accountRouter = router({
  delete: protectedProcedure
    .input(DeleteAccountSchema)
    .mutation(async ({ ctx, input }) =>
      deleteAccount({
        userId: ctx.session.user.id,
        password: input.password,
        headers: await headers(),
      }),
    ),
  profile: router({
    get: protectedProcedure.query(({ ctx }) =>
      getProfile({ userId: ctx.session.user.id }),
    ),
    update: protectedProcedure
      .input(UpdateProfileSchema)
      .mutation(({ input, ctx }) =>
        updateProfile({
          userId: ctx.session.user.id,
          firstName: input.firstName,
          lastName: input.lastName,
        }),
      ),
    updateAvatar: protectedProcedure.mutation(({ ctx }) =>
      updateAvatar({ userId: ctx.session.user.id }),
    ),
  }),
  email: router({
    get: protectedProcedure.query(({ ctx }) =>
      getCurrentEmail({ userId: ctx.session.user.id }),
    ),
  }),
  password: router({
    update: protectedProcedure
      .input(UpdatePasswordSchema)
      .mutation(async ({ input }) =>
        updatePassword({
          currentPassword: input.currentPassword,
          newPassword: input.newPassword,
          headers: await headers(),
        }),
      ),
  }),
  // What the Organization's voice assistant runs on. It belongs to the
  // Organization, and Account settings is where a User sees it.
  claudeConnection: router({
    get: protectedProcedure
      .input(GetClaudeConnectionSchema)
      .query(({ input, ctx }) =>
        getClaudeConnection({ ...input, userId: ctx.session.user.id }),
      ),
    updateApiKey: protectedProcedure
      .input(UpdateAnthropicApiKeySchema)
      .mutation(({ input, ctx }) =>
        updateAnthropicApiKey({ ...input, userId: ctx.session.user.id }),
      ),
    deleteApiKey: protectedProcedure
      .input(DeleteAnthropicApiKeySchema)
      .mutation(({ input, ctx }) =>
        deleteAnthropicApiKey({ ...input, userId: ctx.session.user.id }),
      ),
    updateSubscription: protectedProcedure
      .input(UpdateClaudeSubscriptionSchema)
      .mutation(({ input, ctx }) =>
        updateClaudeSubscription({ ...input, userId: ctx.session.user.id }),
      ),
  }),
  billing: router({
    subscription: router({
      // The Organization's Subscription is read from the Subscription domain:
      // the billing segment displays it, it does not own it.
      get: protectedProcedure.query(async () =>
        getOrganizationSubscription({ headers: await headers() }),
      ),
      getStatus: protectedProcedure.query(async () =>
        getSubscriptionStatus({ headers: await headers() }),
      ),
    }),
    invoices: router({
      list: protectedProcedure.query(async () =>
        listPastInvoices({ headers: await headers() }),
      ),
    }),
    portal: router({
      create: protectedProcedure.mutation(async () =>
        createBillingPortal({ headers: await headers() }),
      ),
    }),
  }),
});
