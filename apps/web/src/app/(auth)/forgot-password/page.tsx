import type { Metadata } from "next";
import { ForgotPasswordForm } from "./_features/forgot-password-form/forgot-password-form.client";

export const metadata: Metadata = {
  title: "Forgot Password",
  description: "Reset your password.",
};

export default async function ForgotPasswordPage() {
  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-2xl font-semibold text-balance sm:text-3xl">
          Reset your password
        </h1>
        <p className="text-muted-foreground">
          Enter your email address and we&apos;ll send you a reset link.
        </p>
      </div>

      <ForgotPasswordForm />
    </div>
  );
}
