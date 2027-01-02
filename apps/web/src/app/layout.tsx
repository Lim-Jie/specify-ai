import { APP_DESCRIPTION, APP_NAME, APP_URL } from "@/app/_constants/app";
import { GoogleAnalytics } from "@/app/_components/google-analytics.client";
import { TRPCProviderWrapper as TRPCProvider } from "@/lib/trpc/trpc-provider.client";
import { isCloud } from "@/utils/environment/env";
import { Analytics } from "@vercel/analytics/next";
import { Toaster } from "@workspace/ui/components/sonner";
import "@workspace/ui/globals.css";
import type { Metadata } from "next";
import { Hanken_Grotesk, JetBrains_Mono } from "next/font/google";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { StopImpersonateButton } from "./_domains/auth/stop-impersonate-button/stop-impersonate-button.client";
import { AppFeedbackProvider } from "./_providers/app-feedback-provider.client";
import { ConsentProvider } from "./_providers/consent-provider.client";
import { ThemeProvider } from "./_providers/theme-provider.client";

const fontSans = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-sans",
});

const fontMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: APP_NAME,
    template: `%s - ${APP_NAME}`,
  },
  description: APP_DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: APP_NAME,
    locale: "en_US",
  },
  // Every page is for the team or for the holder of a link.
  robots: {
    index: false,
    follow: false,
  },
  icons: {
    icon: "/favicon.ico",
    apple: "/images/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className="scroll-smooth"
      data-scroll-behavior="smooth"
    >
      <body
        className={`${fontSans.variable} ${fontMono.variable} flex min-h-screen flex-col font-sans antialiased`}
      >
        <ThemeProvider>
          <ConsentProvider>
            <TRPCProvider>
              <NuqsAdapter>
                <StopImpersonateButton />

                <AppFeedbackProvider>{children}</AppFeedbackProvider>

                <Toaster />
              </NuqsAdapter>
            </TRPCProvider>

            {isCloud() && <GoogleAnalytics />}
          </ConsentProvider>
        </ThemeProvider>

        {isCloud() && <Analytics />}
      </body>
    </html>
  );
}
