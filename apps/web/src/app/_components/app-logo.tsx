import { APP_NAME } from "@/app/_constants/app";
import { isCloud } from "@/utils/environment/env";
import { cn } from "@workspace/ui/lib/utils";
import Link from "next/link";
import type { ComponentProps } from "react";

const LOGO_CLASS_NAME =
  "dark:hover:text-primary-foreground hover:text-foreground font-medium transition-colors";

type Props = Omit<ComponentProps<typeof Link>, "href"> & {
  className?: string;
};

export function AppLogo({ className, ...props }: Props) {
  return (
    <Link href="/" className={cn(LOGO_CLASS_NAME, className)} {...props}>
      {isCloud() ? "/fasterfixes" : APP_NAME}
    </Link>
  );
}

type AppLogoMarkProps = Omit<ComponentProps<typeof Link>, "href"> & {
  className?: string;
};

export function AppLogoMark({ className, ...props }: AppLogoMarkProps) {
  return (
    <Link href="/" className={cn(LOGO_CLASS_NAME, className)} {...props}>
      {isCloud() ? "/ff" : APP_NAME}
    </Link>
  );
}
