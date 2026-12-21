"use client";

import { CodeSnippet } from "@/app/_components/code-snippet";
import { SPECIFY_INSTALL_COMMAND } from "@/app/_domains/project/_helpers/specify-snippets";
import { InstallSnippet } from "@/app/_domains/project/install-snippet/install-snippet.client";
import { useInstanceOrigin } from "@/app/_hooks/use-instance-origin";
import { useTRPC } from "@/lib/trpc/trpc-client";
import { getErrorMessage } from "@/utils/error/get-error-message";
import { matchQueryStatus } from "@/utils/tanstack-query/match-query-status";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@workspace/ui/components/alert";
import { Skeleton } from "@workspace/ui/components/skeleton";
import Link from "next/link";

type InstallSectionProps = {
  projectId: string;
};

export function InstallSection({ projectId }: InstallSectionProps) {
  const trpc = useTRPC();
  const origin = useInstanceOrigin();
  const projectQuery = useQuery(
    trpc.authenticated.projects.get.queryOptions({ projectId }),
  );

  return matchQueryStatus(projectQuery, {
    Loading: (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-22 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    ),
    Errored: (error) => (
      <Alert variant="destructive">
        <AlertTitle>Failed to load the snippet</AlertTitle>
        <AlertDescription>{getErrorMessage(error)}</AlertDescription>
      </Alert>
    ),
    Empty: (
      <p className="text-sm text-muted-foreground">
        This project is unavailable.
      </p>
    ),
    Success: ({ data: project }) => (
      <div className="flex flex-col gap-3">
        <CodeSnippet language="Shell" code={SPECIFY_INSTALL_COMMAND} />
        <InstallSnippet publicId={project.publicId} origin={origin} />
        <p className="text-sm text-muted-foreground">
          See the steps for a{" "}
          <Link
            href="/developers/local"
            className="text-primary hover:underline"
          >
            local
          </Link>{" "}
          or a{" "}
          <Link
            href="/developers/deployed"
            className="text-primary hover:underline"
          >
            deployed site
          </Link>
          .
        </p>
      </div>
    ),
  });
}
