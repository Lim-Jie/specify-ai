"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import {
  averageFirstTextMs,
  type VoiceUsageTotals,
} from "../../_helpers/sum-voice-usage";
import type { GetVoiceUsageOverviewOutput } from "../../_services/get-voice-usage-overview";

type VoiceUsageTableProps = {
  usage: GetVoiceUsageOverviewOutput;
};

export function VoiceUsageTable({ usage }: VoiceUsageTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-full">Project</TableHead>
          <TableHead className="text-right">Conversations</TableHead>
          <TableHead className="text-right">Turns</TableHead>
          <TableHead className="text-right">Tokens in</TableHead>
          <TableHead className="text-right">Tokens out</TableHead>
          <TableHead className="text-right">Avg. time to first words</TableHead>
          <TableHead className="text-right">API price</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {usage.projects.map((project) => (
          <TableRow key={project.projectId}>
            <TableCell>
              <span className="font-medium">{project.projectName}</span>
              {project.organizationName && (
                <span className="block text-xs text-muted-foreground">
                  {project.organizationName}
                </span>
              )}
            </TableCell>
            <UsageCells totals={project} />
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell>All projects</TableCell>
          <UsageCells totals={usage.total} />
        </TableRow>
      </TableFooter>
    </Table>
  );
}

const count = new Intl.NumberFormat("en-US");
const tokens = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

type UsageCellsProps = {
  totals: VoiceUsageTotals;
};

function UsageCells({ totals }: UsageCellsProps) {
  const firstTextMs = averageFirstTextMs(totals);

  return (
    <>
      <NumberCell>{count.format(totals.conversations)}</NumberCell>
      <NumberCell>{count.format(totals.turns)}</NumberCell>
      <NumberCell>{tokens.format(totals.inputTokens)}</NumberCell>
      <NumberCell>{tokens.format(totals.outputTokens)}</NumberCell>
      <NumberCell>
        {firstTextMs === null ? "N/A" : `${(firstTextMs / 1000).toFixed(1)} s`}
      </NumberCell>
      <NumberCell>{dollars.format(totals.apiEquivalentUsd)}</NumberCell>
    </>
  );
}

type NumberCellProps = {
  children: React.ReactNode;
};

function NumberCell({ children }: NumberCellProps) {
  return <TableCell className="text-right tabular-nums">{children}</TableCell>;
}
