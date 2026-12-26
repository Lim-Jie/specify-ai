import { findModelPrice } from "@/app/_domains/voice/_helpers/claude-model-prices";
import { getModelLabel } from "@/app/_domains/voice/_helpers/claude-models";
import {
  formatTokenPrice,
  formatTokens,
  formatUsd,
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

type ModelsTableProps = {
  /** Highest cost first. */
  models: TokenUsageSummary["models"];
};

export function ModelsTable({ models }: ModelsTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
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
            <TableRow key={row.model}>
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
              <TableCell className="text-right">
                {formatUsd(row.cost)}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
