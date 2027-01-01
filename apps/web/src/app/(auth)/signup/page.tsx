import { SourceLink } from "@/app/_components/source-link";
import { APP_NAME } from "@/app/_constants/app";
import { auth } from "@/server/auth";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignupForm } from "./_features/signup-form/signup-form.client";

export const metadata: Metadata = {
  title: "Sign Up",
  description: "Create your account",
};

export default async function SignupPage() {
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
          Create your {APP_NAME} account
        </h1>
      </div>

      <SignupForm />

      <div className="text-center text-base">
        <span className="text-muted-foreground">Already have an account? </span>
        <Link
          href="/login"
          className="font-medium text-primary-text underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </div>

      <SourceLink className="text-center" />
    </div>
  );
}
