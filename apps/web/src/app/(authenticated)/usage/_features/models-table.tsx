import { findModelPrice } from "@/app/_domains/voice/_helpers/claude-model-prices";
import { getModelLabel } from "@/app/_domains/voice/_helpers/claude-models";
import {
  formatCost,
  formatTokenPrice,
  formatTokens,
} from "@/app/_domains/voice/_helpers/format-usage";
import type { TokenUsageSummary } from "@/app/_domains/voice/_helpers/summarize-token-usage";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import { cn } from "@workspace/ui/lib/utils";
import { TABLE_ROW_SIDES } from "./table-sides";

type ModelsTableProps = {
  /** Highest cost first. */
  models: TokenUsageSummary["models"];
};

export function ModelsTable({ models }: ModelsTableProps) {
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow className={cn(TABLE_ROW_SIDES, "hover:bg-transparent")}>
            <TableHead>Model</TableHead>
            <TableHead className="hidden md:table-cell">
              Price per 1M tokens
            </TableHead>
            <TableHead className="text-right">Tokens in</TableHead>
            <TableHead className="text-right">Tokens out</TableHead>
            <TableHead className="text-right">Cost</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="tabular-nums">
          {models.map((row) => {
            const price = findModelPrice(row.model);
            return (
              <TableRow key={row.model} className={TABLE_ROW_SIDES}>
                <TableCell className="font-medium">
                  {getModelLabel(row.model)}
                </TableCell>
                <TableCell className="hidden text-muted-foreground md:table-cell">
                  {price
                    ? `${formatTokenPrice(price.input)} in, ${formatTokenPrice(price.output)} out`
                    : "Unknown"}
                </TableCell>
                <TableCell className="text-right">
                  {formatTokens(row.inputTokens)}
                </TableCell>
                <TableCell className="text-right">
                  {formatTokens(row.outputTokens)}
                </TableCell>
                <TableCell className="text-right">{formatCost(row)}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
