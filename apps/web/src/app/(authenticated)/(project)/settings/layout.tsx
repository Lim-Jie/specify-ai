import type { LayoutParams } from "@/types/next";
import { SettingsNavigation } from "./_features/settings-navigation.client";

export default function SettingsLayout({ children }: LayoutParams) {
  return (
    <>
      <SettingsNavigation />
      {children}
    </>
  );
}
