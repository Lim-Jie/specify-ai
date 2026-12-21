"use client";

import { Button } from "@workspace/ui/components/button";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

type ThemeToggleProps = React.ComponentProps<typeof Button>;

export function ThemeToggle({ ...props }: ThemeToggleProps) {
  const { setTheme, resolvedTheme } = useTheme();

  return (
    <Button
      aria-label="Toggle theme"
      onClick={() => setTheme(resolvedTheme === "light" ? "dark" : "light")}
      {...props}
    >
      {/* The server does not know the theme, so CSS picks the icon: an icon
          picked here would not match the server's HTML. */}
      <Moon aria-hidden="true" className="dark:hidden" />
      <Sun aria-hidden="true" className="hidden dark:block" />
    </Button>
  );
}
