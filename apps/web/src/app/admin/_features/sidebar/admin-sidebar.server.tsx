import { AppLogo } from "@/app/_components/app-logo";
import { SourceLink } from "@/app/_components/source-link";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from "@workspace/ui/components/sidebar";
import * as React from "react";
import { AdminNavigation } from "./admin-navigation.client";
import { SidebarUserDropdown } from "./sidebar-user-dropdown.client";

export async function AdminSidebar({
  ...props
}: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar {...props}>
      <SidebarHeader className="h-14 justify-center px-5 py-0">
        <AppLogo />
      </SidebarHeader>

      <SidebarContent className="gap-3 pt-3">
        <AdminNavigation />
      </SidebarContent>

      <SidebarFooter>
        <SidebarUserDropdown />
        <SourceLink className="px-2.5 pb-1" />
      </SidebarFooter>
    </Sidebar>
  );
}
