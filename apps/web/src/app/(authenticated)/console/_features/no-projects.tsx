import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import { NewProjectButton } from "./new-project-button";

export function NoProjects() {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>No projects yet</EmptyTitle>
        <EmptyDescription>
          A project collects feedback on one site.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <NewProjectButton />
      </EmptyContent>
    </Empty>
  );
}
