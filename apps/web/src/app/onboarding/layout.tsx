import { AppLogo } from "@/app/_components/app-logo";
import { loginUrl } from "@/app/_constants/routes";
import { hasCompletedOnboarding } from "@/app/_domains/user/_services/has-completed-onboarding";
import { auth } from "@/server/auth";
import type { LayoutParams } from "@/types/next";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Setup",
  robots: { index: false, follow: false },
};

export default async function OnboardingLayout({ children }: LayoutParams) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect(loginUrl);
  }

  if (await hasCompletedOnboarding(session.user.id)) {
    redirect("/inbox");
  }

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className="flex h-18 shrink-0 items-center justify-center px-5 sm:justify-start sm:px-8">
        <AppLogo />
      </header>
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 pt-6 pb-24">
        {children}
      </main>
    </div>
  );
}
