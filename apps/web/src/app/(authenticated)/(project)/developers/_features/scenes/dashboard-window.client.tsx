"use client";

import { cn } from "@workspace/ui/lib/utils";
import {
  ChevronRight,
  ChevronsUpDown,
  CodeXml,
  House,
  MessagesSquare,
  PanelLeft,
  Settings2,
  SquarePlay,
  Users,
} from "lucide-react";

const PAGES = [
  { label: "Home", icon: House },
  { label: "Users", icon: Users },
  { label: "Videos", icon: SquarePlay },
  { label: "Conversations", icon: MessagesSquare },
  { label: "Developer docs", icon: CodeXml },
  { label: "Settings", icon: Settings2 },
] as const;

type DashboardWindowProps = {
  page: (typeof PAGES)[number]["label"];
  projectName: string;
  children: React.ReactNode;
};

/** The dashboard, drawn small. The sidebar goes where there is no room. */
export function DashboardWindow({
  page,
  projectName,
  children,
}: DashboardWindowProps) {
  return (
    <div className="relative flex h-full overflow-hidden rounded-md border bg-background shadow-sm">
      <div className="hidden w-34 shrink-0 flex-col gap-0.5 border-r bg-sidebar p-2 text-sidebar-foreground @lg:flex">
        <span className="px-1.5 pt-0.5 pb-3 text-xs font-medium">Specify</span>
        {PAGES.map(({ label, icon: Icon }) => (
          <span
            key={label}
            className={cn(
              "flex items-center gap-1.5 rounded-sm px-1.5 py-1",
              label === page &&
                "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
            )}
          >
            <Icon className="size-3" />
            {label}
          </span>
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 px-3 py-2">
          <PanelLeft className="size-3 shrink-0" />
          <span
            data-target="switcher"
            className="flex min-w-0 items-center gap-1 font-medium"
          >
            <span className="truncate">{projectName}</span>
            <ChevronsUpDown className="size-2.5 shrink-0" />
          </span>
          <ChevronRight className="size-2.5 shrink-0 text-muted-foreground" />
          <span>{page}</span>
        </div>
        <div className="relative flex-1 p-3 pt-1">{children}</div>
      </div>
    </div>
  );
}
