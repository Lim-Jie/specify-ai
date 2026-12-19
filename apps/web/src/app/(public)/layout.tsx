import { SITE_META_DESCRIPTION, SITE_NAME } from "@/app/_constants/seo";
import type { LayoutParams } from "@/types/next";
import type { Metadata } from "next";
import { Footer } from "./_components/footer";
import { Header } from "./_components/header.server";
import { LaunchBanner } from "./_components/launch-banner.client";

export const metadata: Metadata = {
  title: { absolute: SITE_NAME, template: `%s - ${SITE_NAME}` },
  description: SITE_META_DESCRIPTION,
};

export default function PublicLayout({ children }: LayoutParams) {
  return (
    <div>
      <LaunchBanner />
      <Header />
      {children}

      <Footer />
    </div>
  );
}
