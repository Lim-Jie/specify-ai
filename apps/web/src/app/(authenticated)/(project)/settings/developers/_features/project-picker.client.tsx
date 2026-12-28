"use client";

import { CreateProjectDialog } from "@/app/(authenticated)/_features/sidebar/project/create-project-dialog.client";
import { useActiveProject } from "@/app/_domains/project/active-project/active-project-provider.client";
import { Button } from "@workspace/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { Plus } from "lucide-react";

/** Chooses the Project that the rest of a guide is written for. */
export function ProjectPicker() {
  const { activeProject, projects, setActiveProject } = useActiveProject();

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <CreateProjectDialog staysOnPage>
        <Button size="sm">
          <Plus className="size-4" />
          Create project
        </Button>
      </CreateProjectDialog>
      or
      <Select value={activeProject?.id} onValueChange={setActiveProject}>
        <SelectTrigger
          size="sm"
          aria-label="Existing project"
          className="max-w-60 text-foreground"
        >
          <SelectValue placeholder="Select a project" />
        </SelectTrigger>
        <SelectContent position="popper">
          {projects.map((project) => (
            <SelectItem key={project.id} value={project.id}>
              {project.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
