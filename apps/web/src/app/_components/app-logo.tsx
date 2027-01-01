import { APP_NAME } from "@/app/_constants/app";
import { cn } from "@workspace/ui/lib/utils";
import Link from "next/link";
import type { ComponentProps } from "react";

type AppLogoProps = Omit<ComponentProps<typeof Link>, "href">;

/** The mark and the name, as on the website. */
export function AppLogo({ className, ...props }: AppLogoProps) {
  return (
    <Link
      href="/"
      className={cn(
        "inline-flex w-fit items-center gap-2.5 rounded-md text-[1.1875rem] leading-none font-bold tracking-[-0.02em] text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        className,
      )}
      {...props}
    >
      <svg viewBox="0 0 28 28" aria-hidden="true" className="size-7 shrink-0">
        <path className="fill-primary" d="M9 5L25 18L9 25Z" />
        {/* White in both themes, so the front arrow stands out from the back one. */}
        <path fill="#fff" stroke="#9b9b9b" d="M3 3L19 16L3 23Z" />
      </svg>
      {APP_NAME}
    </Link>
  );
}
