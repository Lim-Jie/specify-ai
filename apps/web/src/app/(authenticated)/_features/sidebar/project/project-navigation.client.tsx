"use client";

import { useActiveProject } from "@/app/_domains/project/active-project/active-project-provider.client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import {
  SidebarGroup,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@workspace/ui/components/sidebar";
import { Skeleton } from "@workspace/ui/components/skeleton";
import {
  CodeXml,
  House,
  MessagesSquare,
  Settings2,
  SquarePlay,
  Ticket,
  Users,
} from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { InboxNewCountBadge } from "./inbox-new-count-badge.client";
import { NoProjectsCard } from "./no-projects-card.client";
import { ProjectSwitcher } from "./project-switcher.client";

const DEVELOPER_GUIDES = [
  { label: "Cloud", href: "/developers/cloud" },
  { label: "Self-hosted", href: "/developers/self-hosted" },
  { label: "Local", href: "/developers/local" },
] as const;

export function ProjectNavigation() {
  const { activeProject, projectsQuery } = useActiveProject();
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  const items = [
    { label: "Home", href: "/home" as const, icon: House },
    { label: "Tickets", href: "/tickets" as const, icon: Ticket },
    { label: "Users", href: "/users" as const, icon: Users },
    { label: "Videos", href: "/videos" as const, icon: SquarePlay },
    {
      label: "Conversations",
      href: "/conversations" as const,
      icon: MessagesSquare,
    },
    {
      label: "Developer docs",
      href: "/developers" as const,
      icon: CodeXml,
    },
    { label: "Settings", href: "/settings" as const, icon: Settings2 },
  ];

  return matchQueryStatus(projectsQuery, {
    Loading: (
      <SidebarGroup>
        <div className="flex flex-col gap-2 px-2">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      </SidebarGroup>
    ),
    Errored: (error) => (
      <SidebarGroup>
        <div className="mx-2 flex flex-col gap-1 rounded-lg border border-dashed border-sidebar-border p-4 text-center">
          <p className="text-sm font-medium text-destructive">
            Failed to load your projects
          </p>
          <p className="text-xs text-muted-foreground">
            {getErrorMessage(error)}
          </p>
        </div>
      </SidebarGroup>
    ),
    Empty: <NoProjectsCard />,
    Success: () =>
      activeProject ? (
        <SidebarGroup>
          <ProjectSwitcher />
          <SidebarMenu>
            {items.map((item) => (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  asChild
                  isActive={
                    pathname === item.href ||
                    pathname.startsWith(`${item.href}/`)
                  }
                  tooltip={item.label}
                  className={cn(
                    "data-[active=true]:[&>svg]:text-primary",
                    // The open guide below is highlighted instead, while it shows.
                    item.href === "/developers" &&
                      "group-data-[state=expanded]:data-[active=true]:not-hover:bg-transparent",
                  )}
                >
                  <Link href={item.href} onClick={() => setOpenMobile(false)}>
                    <item.icon />
                    <span>{item.label}</span>
                  </Link>
                </SidebarMenuButton>
                {item.href === "/home" && (
                  <InboxNewCountBadge projectId={activeProject.id} />
                )}
                {item.href === "/developers" && (
                  <DeveloperGuides
                    pathname={pathname}
                    onNavigate={() => setOpenMobile(false)}
                  />
                )}
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      ) : (
        <></>
      ),
  });
}

type DeveloperGuidesProps = {
  pathname: string;
  onNavigate: () => void;
};

function DeveloperGuides({ pathname, onNavigate }: DeveloperGuidesProps) {
  return (
    <SidebarMenuSub>
      {DEVELOPER_GUIDES.map((guide) => (
        <SidebarMenuSubItem key={guide.href}>
          <SidebarMenuSubButton asChild isActive={pathname === guide.href}>
            <Link href={guide.href} onClick={onNavigate}>
              <span>{guide.label}</span>
            </Link>
          </SidebarMenuSubButton>
        </SidebarMenuSubItem>
      ))}
    </SidebarMenuSub>
  );
}
