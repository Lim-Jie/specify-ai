import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { FolderOpen } from "lucide-react";
import { CreateProjectDialog } from "@/app/(authenticated)/_features/sidebar/project/create-project-dialog.client";

export function NoProjects() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <FolderOpen />
        </EmptyMedia>
        <EmptyTitle>No projects yet</EmptyTitle>
        <EmptyDescription>
          A project collects feedback on one site.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <CreateProjectDialog />
      </EmptyContent>
    </Empty>
  );
}
