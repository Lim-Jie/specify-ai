"use client";

import { SiteUrlLink } from "@/app/_domains/project/_components/site-url-link";
import { useActiveProject } from "@/app/_domains/project/active-project/active-project-provider.client";
import {
  formatCost,
  formatTokens,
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
import { cn } from "@workspace/ui/lib/utils";
import { useRouter } from "next/navigation";
import type { GetUsageOverviewOutput } from "../_services/get-usage-overview";
import { TABLE_ROW_SIDES } from "./table-sides";

type ProjectsTableProps = {
  projects: GetUsageOverviewOutput["projects"];
};

export function ProjectsTable({ projects }: ProjectsTableProps) {
  const { setActiveProject } = useActiveProject();
  const router = useRouter();
  const byCost = [...projects].sort((a, b) => b.cost - a.cost);

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow className={cn(TABLE_ROW_SIDES, "hover:bg-transparent")}>
            <TableHead className="w-full">Project</TableHead>
            <TableHead className="text-right">Tokens</TableHead>
            <TableHead className="text-right">Cost</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="tabular-nums">
          {byCost.map((project) => (
            <TableRow key={project.id} className={TABLE_ROW_SIDES}>
              {/* No width of its own, so a long address ends in dots, not in a scroll. */}
              <TableCell className="max-w-0 py-3">
                <Button
                  variant="link"
                  className="h-auto max-w-full p-0 font-medium text-foreground"
                  // Users shows what each one cost, and the latest conversations.
                  onClick={() => {
                    setActiveProject(project.id);
                    router.push("/users");
                  }}
                >
                  <span className="truncate">{project.name}</span>
                </Button>
                <SiteUrlLink
                  siteUrl={project.siteUrl}
                  className="block truncate text-sm text-muted-foreground"
                />
              </TableCell>
              <TableCell className="text-right">
                {formatTokens(project.tokens)}
              </TableCell>
              <TableCell className="text-right">
                {formatCost(project)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
