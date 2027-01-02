"use client";

import { cn } from "@workspace/ui/lib/utils";
import {
  ChevronRight,
  ChevronsUpDown,
  House,
  PanelLeft,
  Settings2,
  SquarePlay,
  Ticket,
  Users,
} from "lucide-react";
import { BrowserWindow } from "./browser-window.client";

const PAGES = [
  { label: "Home", path: "/home", icon: House },
  { label: "Tickets", path: "/tickets", icon: Ticket },
  { label: "Users", path: "/users", icon: Users },
  { label: "Videos", path: "/videos", icon: SquarePlay },
  { label: "Settings", path: "/settings", icon: Settings2 },
] as const;

type DashboardWindowProps = {
  page: (typeof PAGES)[number]["label"];
  projectName: string;
  /** Where the dashboard runs, without the protocol. */
  host: string;
  /** What opens under the name of the Project in the sidebar. */
  projectMenu: React.ReactNode;
  /** What lies over the whole page, such as a dialog. */
  overlay?: React.ReactNode;
  children: React.ReactNode;
};

/** The dashboard, drawn small. */
export function DashboardWindow({
  page,
  projectName,
  host,
  projectMenu,
  overlay,
  children,
}: DashboardWindowProps) {
  const path = PAGES.find(({ label }) => label === page)?.path;

  return (
    <BrowserWindow
      address={
        <span className="truncate">
          {host}
          {path}
        </span>
      }
    >
      <div className="flex h-full">
        <div className="flex w-34 shrink-0 flex-col gap-0.5 border-r bg-sidebar p-2 text-sidebar-foreground">
          <span className="flex items-center gap-1.5 px-1.5 pt-0.5 pb-2 text-xs font-bold">
            <svg viewBox="0 0 28 28" className="size-4 shrink-0">
              <path className="fill-primary" d="M9 5L25 18L9 25Z" />
              <path fill="#fff" stroke="#9b9b9b" d="M3 3L19 16L3 23Z" />
            </svg>
            Specify
          </span>
          <span className="flex flex-col px-1.5 pt-0.5 pb-2">
            <SidebarLabel>Organization</SidebarLabel>
            <span className="truncate font-semibold">Acme Studio</span>
          </span>
          <div className="relative">
            <span
              data-target="switcher"
              className="flex items-center justify-between gap-1 px-1.5 py-1"
            >
              <span className="flex min-w-0 flex-col">
                <SidebarLabel>Project</SidebarLabel>
                <span className="truncate font-semibold">{projectName}</span>
              </span>
              <ChevronsUpDown className="size-2.5 shrink-0 text-muted-foreground" />
            </span>
            {projectMenu}
          </div>
          {PAGES.map(({ label, icon: Icon }) => (
            <span
              key={label}
              className={cn(
                "flex items-center gap-1.5 rounded-sm px-1.5 py-1",
                label === page &&
                  "bg-sidebar-primary/8 font-semibold text-sidebar-accent-foreground",
              )}
            >
              <Icon
                className={cn(
                  "size-3",
                  label === page
                    ? "text-primary-text"
                    : "text-muted-foreground",
                )}
              />
              {label}
            </span>
          ))}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-2 px-3 py-2">
            <PanelLeft className="size-3 shrink-0" />
            <span className="truncate text-muted-foreground">
              {projectName}
            </span>
            <ChevronRight className="size-2.5 shrink-0 text-muted-foreground" />
            <span>{page}</span>
          </div>
          <div className="relative flex-1 p-3 pt-1">{children}</div>
        </div>
      </div>
      {overlay}
    </BrowserWindow>
  );
}

type SidebarLabelProps = {
  children: string;
};

/** Says what the name under it is. */
function SidebarLabel({ children }: SidebarLabelProps) {
  return (
    <span className="text-[9px] leading-3 text-muted-foreground">
      {children}
    </span>
  );
}
