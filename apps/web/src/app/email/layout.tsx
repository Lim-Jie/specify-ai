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
    <div className="flex min-h-screen flex-col bg-background px-4">
      <header className="mx-auto flex w-full max-w-xl justify-center py-6">
        <AppLogo className="text-lg" />
      </header>
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center pb-16">
        {children}
      </main>
    </div>
  );
}
