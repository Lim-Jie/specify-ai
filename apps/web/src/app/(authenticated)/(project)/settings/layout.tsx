import type { LayoutParams } from "@/types/next";
import { SettingsFrame } from "./_features/settings-frame.client";

export default function SettingsLayout({ children }: LayoutParams) {
  return <SettingsFrame>{children}</SettingsFrame>;
}
