/**
 * Tailwind config for email templates.
 *
 * Email clients don't support CSS variables, so we duplicate the theme
 * colors from globals.css as static hex values. Keep these in sync when
 * the app theme changes.
 * The dark ones are in `email-layout.tsx`.
 */
export const emailTailwindConfig = {
  theme: {
    extend: {
      colors: {
        background: "#ffffff",
        foreground: "#191919",
        card: "#ffffff",
        primary: "#ff5c00",
        "primary-foreground": "#ffffff",
        "primary-text": "#c94700",
        secondary: "#f5f5f5",
        "muted-foreground": "#5e5e5e",
        border: "#dedede",
      },
    },
  },
} as const;
