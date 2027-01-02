"use client";

import { useActiveProject } from "@/app/_domains/project/active-project/active-project-provider.client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import {
  SidebarGroupLabel,
  useSidebar,
} from "@workspace/ui/components/sidebar";
import { ChevronsUpDown, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { CreateProjectDialog } from "./create-project-dialog.client";

/** The heading of the Project's links, which also changes the Project. */
export function ProjectSwitcher() {
  const { activeProject, projects, setActiveProject } = useActiveProject();
  const router = useRouter();
  const { setOpenMobile } = useSidebar();
  const [isCreating, setIsCreating] = React.useState(false);

  const handleSwitch = (projectId: string) => {
    // The menu also reports a click on the current Project.
    if (projectId === activeProject?.id) return;
    setActiveProject(projectId);
    setOpenMobile(false);
    router.push("/home");
  };

  return (
    <>
      <DropdownMenu>
        <SidebarGroupLabel asChild>
          <DropdownMenuTrigger className="relative h-auto w-full cursor-pointer justify-between gap-2 py-1.5 text-left hover:bg-sidebar-accent focus-visible:z-10 data-[state=open]:bg-sidebar-accent">
            <span className="flex min-w-0 flex-col">
              <span aria-hidden className="text-xs font-normal">
                Project
              </span>
              <span className="truncate text-base font-semibold text-sidebar-foreground">
                <span className="sr-only">Project: </span>
                {activeProject?.name}
              </span>
            </span>
            <ChevronsUpDown />
          </DropdownMenuTrigger>
        </SidebarGroupLabel>
        <DropdownMenuContent
          className="w-(--radix-dropdown-menu-trigger-width)"
          align="start"
        >
          <DropdownMenuLabel>Projects</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={activeProject?.id}
            onValueChange={handleSwitch}
          >
            {projects.map((project) => (
              <DropdownMenuRadioItem
                key={project.id}
                value={project.id}
                className="cursor-pointer"
              >
                <span className="truncate">{project.name}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setIsCreating(true)}>
            <Plus />
            Create project
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <CreateProjectDialog open={isCreating} onOpenChange={setIsCreating} />
    </>
  );
}
