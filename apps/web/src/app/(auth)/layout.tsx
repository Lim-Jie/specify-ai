import { AppLogo } from "@/app/_components/app-logo";
import type { LayoutParams } from "@/types/next";

/** The pages before the dashboard, in the looks of the website. */
export default function AuthLayout({ children }: LayoutParams) {
  return (
    <div className="relative isolate flex min-h-svh flex-col overflow-hidden bg-background">
      {/* The light of the website's first screen: it starts at the edge. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[44svh] bg-[linear-gradient(to_top,rgb(255_92_0/0.62),rgb(255_104_14/0.4)_16%,rgb(255_120_36/0.22)_34%,rgb(255_138_60/0.1)_54%,rgb(255_150_76/0.03)_76%,rgb(255_160_90/0))] dark:opacity-60"
      />

      <header className="flex h-18 shrink-0 items-center justify-center px-5 sm:justify-start sm:px-8">
        <AppLogo />
      </header>

      <main className="mx-auto flex w-full max-w-100 flex-1 flex-col justify-center px-5 pt-6 pb-[22svh]">
        {children}
      </main>
    </div>
  );
}
