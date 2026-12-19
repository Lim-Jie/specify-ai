"use client";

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
import { CopyButton } from "@workspace/ui/components/copy-button";
import { Skeleton } from "@workspace/ui/components/skeleton";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/ui/components/tabs";
import Link from "next/link";

import {
  buildSpecifyReactSnippet,
  buildSpecifyScriptSnippet,
} from "../../_helpers/specify-snippets";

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
      <div className="flex flex-col gap-4">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-16 w-full" />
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
      <div className="flex flex-col gap-4">
        <Tabs defaultValue="script">
          <TabsList>
            <TabsTrigger value="script">Script tag</TabsTrigger>
            <TabsTrigger value="react">React</TabsTrigger>
          </TabsList>
          <TabsContent value="script" className="flex flex-col gap-2">
            <Snippet
              code={buildSpecifyScriptSnippet(project.publicId, origin)}
            />
            <p className="text-sm text-muted-foreground">
              Add it to the root layout, so it loads on every page.
            </p>
          </TabsContent>
          <TabsContent value="react" className="flex flex-col gap-2">
            <Snippet
              code={buildSpecifyReactSnippet(project.publicId, origin)}
            />
            <p className="text-sm text-muted-foreground">
              The package is not on npm: it comes from packages/assistant in
              this repository. Use the script tag anywhere else.
            </p>
          </TabsContent>
        </Tabs>
        <p className="text-sm text-muted-foreground">
          Only people with a reviewer link see it. Create one on the{" "}
          <Link href="/reviewers" className="text-primary hover:underline">
            Reviewers
          </Link>{" "}
          page.
        </p>
      </div>
    ),
  });
}

type SnippetProps = {
  code: string;
};

function Snippet({ code }: SnippetProps) {
  return (
    <div className="relative rounded-md border bg-muted p-3 pr-10">
      <pre className="font-mono text-sm leading-relaxed break-words whitespace-pre-wrap">
        <code>{code}</code>
      </pre>
      <CopyButton
        content={code}
        variant="ghost"
        size="icon-xs"
        className="absolute top-2 right-2"
      />
    </div>
  );
}
