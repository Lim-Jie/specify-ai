import { AppLogo } from "@/app/_components/app-logo";
import type { LayoutParams } from "@/types/next";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Status emails",
  // The pages are keyed by a private token.
  robots: { index: false, follow: false },
};

// Bare public pages reached from the status emails and their confirmation:
// logo only, and no session required.
export default function EmailLayout({ children }: LayoutParams) {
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
