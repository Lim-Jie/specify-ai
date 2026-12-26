import { readClientIp } from "@/server/http/read-client-ip";
import {
  protectedProcedure,
  publicProcedure,
  router,
} from "@/server/trpc/trpc";
import { TRPCError } from "@trpc/server";
import { headers } from "next/headers";
import { AccountEmailSchema } from "./_services/account-email.schema";
import { claimAccountAttempt } from "./_services/claim-account-attempt";
import { registerUser } from "./_services/register-user";
import { RegisterUserSchema } from "./_services/register-user.schema";
import { requestPasswordReset } from "./_services/request-password-reset";
import { RequestPasswordResetSchema } from "./_services/request-password-reset.schema";
import { resetPassword } from "./_services/reset-password";
import { ResetPasswordSchema } from "./_services/reset-password.schema";
import { sendVerificationEmail } from "./_services/send-verification-email";
import { SendVerificationEmailSchema } from "./_services/send-verification-email.schema";
import { signInUser } from "./_services/sign-in-user";
import { SignInUserSchema } from "./_services/sign-in-user.schema";
import { stopImpersonate } from "./_services/stop-impersonate";

const TOO_MANY_ATTEMPTS = {
  code: "TOO_MANY_REQUESTS",
  message: "Too many attempts. Try again later.",
} as const;

// Nobody is signed in here, so these count by client rather than by User.
const accountProcedure = publicProcedure.use(async ({ ctx, next }) => {
  const isAllowed = await claimAccountAttempt({
    ip: readClientIp(ctx.headers),
  });
  if (!isAllowed) throw new TRPCError(TOO_MANY_ATTEMPTS);
  return next();
});

/** An account procedure that sends an email to the address it is given. */
const accountEmailProcedure = publicProcedure
  .input(AccountEmailSchema)
  .use(async ({ ctx, input, next }) => {
    const isAllowed = await claimAccountAttempt({
      ip: readClientIp(ctx.headers),
      email: input.email,
    });
    if (!isAllowed) throw new TRPCError(TOO_MANY_ATTEMPTS);
    return next();
  });

export const authRouter = router({
  signInUser: accountProcedure
    .input(SignInUserSchema)
    .mutation(({ input }) => signInUser(input)),

  registerUser: accountEmailProcedure
    .input(RegisterUserSchema)
    .mutation(({ input }) => registerUser(input)),

  requestPasswordReset: accountEmailProcedure
    .input(RequestPasswordResetSchema)
    .mutation(async ({ input }) =>
      requestPasswordReset({ email: input.email, headers: await headers() }),
    ),

  resetPassword: accountProcedure
    .input(ResetPasswordSchema)
    .mutation(async ({ input }) =>
      resetPassword({
        token: input.token,
        password: input.password,
        headers: await headers(),
      }),
    ),

  sendVerificationEmail: accountEmailProcedure
    .input(SendVerificationEmailSchema)
    .mutation(async ({ input }) =>
      sendVerificationEmail({ email: input.email, headers: await headers() }),
    ),

  stopImpersonate: protectedProcedure.mutation(async () =>
    stopImpersonate({ headers: await headers() }),
  ),
});
