import { CreateProjectDialog } from "@/app/(authenticated)/_features/sidebar/project/create-project-dialog.client";
import { Button } from "@workspace/ui/components/button";
import { Plus } from "lucide-react";

export function NewProjectButton() {
  return (
    <CreateProjectDialog>
      <Button>
        <Plus />
        New project
      </Button>
    </CreateProjectDialog>
  );
}
