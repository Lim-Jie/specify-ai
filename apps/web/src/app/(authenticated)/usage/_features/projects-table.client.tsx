"use client";

import { SiteUrlLink } from "@/app/_domains/project/_components/site-url-link";
import { useActiveProject } from "@/app/_domains/project/active-project/active-project-provider.client";
import {
  formatTokens,
  formatUsd,
} from "@/app/_domains/voice/_helpers/format-usage";
import { Button } from "@workspace/ui/components/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import { useRouter } from "next/navigation";
import type { GetUsageOverviewOutput } from "../_services/get-usage-overview";

type ProjectsTableProps = {
  projects: GetUsageOverviewOutput["projects"];
};

export function ProjectsTable({ projects }: ProjectsTableProps) {
  const { setActiveProject } = useActiveProject();
  const router = useRouter();
  const byCost = [...projects].sort((a, b) => b.cost - a.cost);

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Project</TableHead>
          <TableHead className="text-right">Tokens</TableHead>
          <TableHead className="text-right">Cost</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="tabular-nums">
        {byCost.map((project) => (
          <TableRow key={project.id}>
            <TableCell>
              <Button
                variant="link"
                className="h-auto p-0 font-medium"
                // The voice assistant's usage comes from its conversations.
                onClick={() => {
                  setActiveProject(project.id);
                  router.push("/conversations");
                }}
              >
                {project.name}
              </Button>
              <SiteUrlLink
                siteUrl={project.siteUrl}
                className="block w-fit text-xs text-muted-foreground"
              />
            </TableCell>
            <TableCell className="text-right">
              {formatTokens(project.tokens)}
            </TableCell>
            <TableCell className="text-right">
              {formatUsd(project.cost)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
