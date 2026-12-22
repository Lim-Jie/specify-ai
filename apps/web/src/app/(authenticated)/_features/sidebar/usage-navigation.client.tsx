"use client";

import {
  SidebarGroup,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@workspace/ui/components/sidebar";
import { ChartColumn } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** The one page that covers every Project, so it stands above them. */
export function UsageNavigation() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  return (
    <SidebarGroup>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton
            asChild
            isActive={pathname === "/usage"}
            tooltip="Usage"
            className="data-[active=true]:[&>svg]:text-primary"
          >
            <Link href="/usage" onClick={() => setOpenMobile(false)}>
              <ChartColumn />
              <span>Usage</span>
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarGroup>
  );
}
