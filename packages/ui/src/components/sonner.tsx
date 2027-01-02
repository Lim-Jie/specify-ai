"use client";

import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { Toaster as Sonner, type ToasterProps } from "sonner";

function Toaster({ ...props }: ToasterProps) {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="text-success size-4.5" />,
        info: <InfoIcon className="text-info size-4.5" />,
        warning: <TriangleAlertIcon className="text-warning size-4.5" />,
        error: <OctagonXIcon className="text-destructive size-4.5" />,
        loading: (
          <Loader2Icon className="text-muted-foreground size-4.5 animate-spin" />
        ),
      }}
      toastOptions={{
        // Important, because the styles of the library are not in a layer.
        classNames: {
          toast: "gap-2.5! font-sans! text-base! shadow-md!",
          title: "font-medium!",
          description: "text-sm! text-muted-foreground!",
          actionButton: "rounded-md! bg-foreground! text-background!",
        },
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "0.625rem",
        } as React.CSSProperties
      }
      {...props}
    />
  );
}

export { Toaster };
