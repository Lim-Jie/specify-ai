import { forgotPasswordUrl, loginUrl } from "@/app/_constants/routes";
import type { PageParams } from "@/types/next";
import { Button } from "@workspace/ui/components/button";
import Link from "next/link";
import { ResetPasswordForm } from "./_features/reset-password-form/reset-password-form.client";

type ResetPasswordOutcomeProps = {
  success?: string | string[];
  error?: string | string[];
  token?: string | string[];
};

function ResetPasswordOutcome({
  success,
  error,
  token,
}: ResetPasswordOutcomeProps) {
  if (success === "true") {
    return (
      <div className="flex flex-col gap-7">
        <div className="flex flex-col gap-2 text-center">
          <h1 className="text-2xl font-semibold text-balance sm:text-3xl">
            Password reset
          </h1>
          <p className="text-muted-foreground">
            Your password has been reset successfully. You can now sign in with
            your new password.
          </p>
        </div>

        <div className="flex justify-center">
          <Button asChild>
            <Link href={loginUrl}>Sign in</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (error === "INVALID_TOKEN") {
    return (
      <div className="flex flex-col gap-7">
        <div className="flex flex-col gap-2 text-center">
          <h1 className="text-2xl font-semibold text-balance sm:text-3xl">
            This link no longer works
          </h1>
          <p className="text-muted-foreground">
            It has expired or was already used. Request a new one to reset your
            password.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <Button className="w-full" asChild>
            <Link href={forgotPasswordUrl}>Request a new link</Link>
          </Button>
          <Button variant="outline" className="w-full" asChild>
            <Link href={loginUrl}>Back to sign in</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (token) {
    return (
      <div className="flex flex-col gap-7">
        <div className="flex flex-col gap-2 text-center">
          <h1 className="text-2xl font-semibold text-balance sm:text-3xl">
            Reset your password
          </h1>
          <p className="text-muted-foreground">
            Enter your new password below to reset your account password.
          </p>
        </div>

        <ResetPasswordForm token={token as string} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-2xl font-semibold text-balance sm:text-3xl">
          This link is incomplete
        </h1>
        <p className="text-muted-foreground">
          Open the link from your email again, or request a new one.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <Button className="w-full" asChild>
          <Link href={forgotPasswordUrl}>Request a new link</Link>
        </Button>
        <Button variant="outline" className="w-full" asChild>
          <Link href={loginUrl}>Back to sign in</Link>
        </Button>
      </div>
    </div>
  );
}

export default async function ResetPasswordPage({ searchParams }: PageParams) {
  const { success, error, token } = await searchParams;

  return <ResetPasswordOutcome success={success} error={error} token={token} />;
}
