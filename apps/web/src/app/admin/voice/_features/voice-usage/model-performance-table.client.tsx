"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import { modelName } from "@workspace/voice-protocol";
import { formatSeconds } from "../../_helpers/format-seconds";
import type { ModelPerformance } from "../../_helpers/summarize-model-performance";
import { NumberCell } from "./number-cell";

type ModelPerformanceTableProps = {
  models: ModelPerformance[];
};

export function ModelPerformanceTable({ models }: ModelPerformanceTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow className="*:first:pl-5 *:last:pr-5 hover:bg-transparent">
          <TableHead className="w-full">Model</TableHead>
          <TableHead className="text-right">Answers</TableHead>
          <TableHead className="text-right">First words</TableHead>
          <TableHead className="text-right">Slowest 10%</TableHead>
          <TableHead className="text-right">Whole answer</TableHead>
          <TableHead className="text-right">Live edits</TableHead>
          <TableHead className="text-right">Time per edit</TableHead>
          <TableHead className="text-right">API price per turn</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {models.map((row) => (
          <TableRow key={row.model} className="*:first:pl-5 *:last:pr-5">
            <TableCell className="font-medium">
              {modelName(row.model)}
            </TableCell>
            <NumberCell>{count.format(row.answers)}</NumberCell>
            <NumberCell>{formatSeconds(row.firstTextMs)}</NumberCell>
            <NumberCell>{formatSeconds(row.slowFirstTextMs)}</NumberCell>
            <NumberCell>{formatSeconds(row.answerMs)}</NumberCell>
            <NumberCell>{count.format(row.liveEdits)}</NumberCell>
            <NumberCell>{formatSeconds(row.liveEditMs)}</NumberCell>
            <NumberCell>
              {row.usdPerTurn === null ? "N/A" : dollars.format(row.usdPerTurn)}
            </NumberCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

const count = new Intl.NumberFormat("en-US");
// A turn costs a few cents, and the models differ by less than one.
const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
});
