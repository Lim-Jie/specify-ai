import { AppLogoMark } from "@/app/_components/app-logo";
import { SourceCredit } from "@/app/_components/source-credit";
import { isCloud } from "@/utils/environment/env";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@workspace/ui/components/sidebar";
import { ArrowUpRight, BookOpen } from "lucide-react";
import * as React from "react";
import { AppNavigation } from "./app-navigation.client";
import { ConsoleNavigation } from "./console-navigation.client";
import { OrganizationSwitcher } from "./organization/organization-switcher.client";
import { ProjectNavigation } from "./project/project-navigation.client";
import { SidebarUserDropdown } from "./sidebar-user-dropdown.client";

export async function AuthenticatedSidebar({
  ...props
}: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar {...props}>
      <SidebarHeader>
        <div className="flex items-center gap-2">
          <AppLogoMark className="shrink-0 px-1" />
          <OrganizationSwitcher />
        </div>
      </SidebarHeader>

      <SidebarContent>
        <ConsoleNavigation />
        <ProjectNavigation />
        <AppNavigation />
      </SidebarContent>

      <SidebarFooter>
        {/* `/docs` exists in cloud mode only. Elsewhere it leads to the login. */}
        {isCloud() && (
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton asChild tooltip="Documentation">
                <a href="/docs" target="_blank" rel="noopener noreferrer">
                  <BookOpen />
                  <span>Documentation</span>
                  <ArrowUpRight className="size-3.5 text-muted-foreground" />
                </a>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        )}
        <SidebarUserDropdown />
        <SourceCredit className="px-2 pb-1" />
      </SidebarFooter>
    </Sidebar>
  );
}
