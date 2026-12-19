import { Specify } from "@specify/assistant/react";
import type { Metadata, Viewport } from "next";
import { Jost } from "next/font/google";
import type { ReactNode } from "react";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

import "./globals.css";

const jost = Jost({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-jost",
});

export const metadata: Metadata = {
  title: { default: "Tanah Ceramics", template: "%s | Tanah Ceramics" },
  description:
    "Stoneware thrown and fired in small batches at our studio in Shah Alam.",
};

export const viewport: Viewport = { themeColor: "#1f1d1b" };

const projectId = process.env.NEXT_PUBLIC_SPECIFY_PROJECT_ID;
const apiOrigin = process.env.NEXT_PUBLIC_SPECIFY_ORIGIN;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={jost.variable}>
      <body>
        <a className="skip-link" href="#content">
          Skip to content
        </a>
        <SiteHeader />
        <main id="content">{children}</main>
        <SiteFooter />
        {projectId && apiOrigin && (
          <Specify projectId={projectId} apiOrigin={apiOrigin} />
        )}
      </body>
    </html>
  );
}
