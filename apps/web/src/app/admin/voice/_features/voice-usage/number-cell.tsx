import { TableCell } from "@workspace/ui/components/table";

type NumberCellProps = {
  children: React.ReactNode;
};

export function NumberCell({ children }: NumberCellProps) {
  return <TableCell className="text-right tabular-nums">{children}</TableCell>;
}
