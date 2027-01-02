import { signupUrl } from "@/app/_constants/routes";
import { SourceLink } from "@/app/_components/source-link";
import { APP_NAME } from "@/app/_constants/app";
import { auth } from "@/server/auth";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "./_features/login-form/login-form.client";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your account.",
};

export default async function LoginPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (session) {
    redirect("/inbox");
  }
  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-2xl font-semibold text-balance sm:text-3xl">
          Sign in to {APP_NAME}
        </h1>
      </div>

      <Suspense>
        <LoginForm />
      </Suspense>

      <div className="text-center text-base">
        <span className="text-muted-foreground">
          Don&apos;t have an account?{" "}
        </span>
        <Link
          href={signupUrl}
          className="font-medium text-primary-text underline-offset-4 hover:underline"
        >
          Sign up
        </Link>
      </div>

      <SourceLink className="text-center" />
    </div>
  );
}
