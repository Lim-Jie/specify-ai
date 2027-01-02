"use client";

import { DashboardPageContent } from "@/app/_components/dashboard/dashboard-page-content";
import { usePathname } from "next/navigation";
import { SettingsNavigation } from "./settings-navigation.client";

type SettingsFrameProps = {
  children: React.ReactNode;
};

/** What every page of Settings shares, so a tab keeps the keyboard's focus. */
export function SettingsFrame({ children }: SettingsFrameProps) {
  const isDeveloperDocs = usePathname().startsWith("/settings/developers");

  return (
    <DashboardPageContent
      title="Settings"
      width="settings"
      breadcrumbs={
        isDeveloperDocs
          ? [
              { label: "Settings", link: "/settings" },
              { label: "Developer docs" },
            ]
          : [{ label: "Settings" }]
      }
    >
      <SettingsNavigation />
      {children}
    </DashboardPageContent>
  );
}
