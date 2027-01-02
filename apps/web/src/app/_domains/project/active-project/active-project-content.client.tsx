"use client";

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@workspace/ui/components/empty";
import type { JSX, ReactNode } from "react";
import { useActiveProject } from "./active-project-provider.client";

type ActiveProject = NonNullable<
  ReturnType<typeof useActiveProject>["activeProject"]
>;

type ActiveProjectContentProps = {
  /** Shaped like the content, until the Project is known. */
  loading: JSX.Element;
  /** What choosing a Project brings, where there is none. */
  emptyDescription: string;
  children: (project: ActiveProject) => ReactNode;
};

/** The part of a page that needs the Project chosen in the sidebar. */
export function ActiveProjectContent({
  loading,
  emptyDescription,
  children,
}: ActiveProjectContentProps) {
  const { activeProject, isPending } = useActiveProject();

  if (isPending) return loading;
  if (activeProject) return children(activeProject);

  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>Select a project</EmptyTitle>
        <EmptyDescription>{emptyDescription}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
