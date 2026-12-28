"use client";

import { usePathname } from "next/navigation";
import { LinkTabs } from "../_components/link-tabs";

const SECTIONS = [
  { label: "General", href: "/settings" },
  { label: "Developer docs", href: "/settings/developers" },
] as const;

const DEVELOPER_GUIDES = [
  { label: "Cloud", href: "/settings/developers/cloud" },
  { label: "Self-hosted", href: "/settings/developers/self-hosted" },
  { label: "Local", href: "/settings/developers/local" },
] as const;

/** Chooses the section of Settings and, in the Developer docs, the guide. */
export function SettingsNavigation() {
  const pathname = usePathname();
  const isDeveloperDocs = pathname.startsWith("/settings/developers");

  return (
    <div className="mb-6 grid gap-3 lg:grid-cols-3 lg:gap-8">
      <LinkTabs
        label="Settings"
        links={SECTIONS}
        current={isDeveloperDocs ? "/settings/developers" : "/settings"}
      />
      {isDeveloperDocs && (
        <div className="lg:col-span-2">
          <LinkTabs
            label="Guides"
            links={DEVELOPER_GUIDES}
            current={pathname}
          />
        </div>
      )}
    </div>
  );
}
