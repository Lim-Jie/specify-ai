import {
  getSuggestedChangeName,
  type SuggestedChange,
} from "@/app/_domains/feedback/_helpers/suggested-changes";
import { isCssColor } from "@/app/_domains/feedback/_helpers/is-css-color";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import { ArrowRight } from "lucide-react";

type SuggestedChangesTableProps = {
  changes: SuggestedChange[];
};

export function SuggestedChangesTable({ changes }: SuggestedChangesTableProps) {
  return (
    <div className="rounded-md border">
      <Table className="table-fixed text-xs">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="h-8 w-2/5 px-3 text-xs text-muted-foreground sm:w-[32%]">
              Element
            </TableHead>
            {/* Too narrow for three columns on a phone: the name of the change
                moves under the element there. */}
            <TableHead className="hidden h-8 w-[26%] px-3 text-xs text-muted-foreground sm:table-cell">
              Change
            </TableHead>
            <TableHead className="h-8 px-3 text-xs text-muted-foreground">
              Before and after
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {changes.map((change, index) => (
            <TableRow
              // Two changes can touch one property of one element.
              key={index}
              className="hover:bg-transparent"
            >
              <TableCell className="px-3 py-2 align-top whitespace-normal">
                <p className="break-words">{change.label}</p>
                <p
                  className="truncate font-mono text-[11px] text-muted-foreground"
                  title={change.selector}
                >
                  {change.selector}
                </p>
                <p className="mt-1 text-muted-foreground sm:hidden">
                  {getSuggestedChangeName(change)}
                </p>
              </TableCell>
              <TableCell className="hidden px-3 py-2 align-top break-words whitespace-normal text-muted-foreground sm:table-cell">
                {getSuggestedChangeName(change)}
              </TableCell>
              <TableCell className="px-3 py-2 align-top whitespace-normal">
                <ChangeValues change={change} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

type ChangeValuesProps = {
  change: SuggestedChange;
};

function ChangeValues({ change }: ChangeValuesProps) {
  if (change.kind === "add") {
    // Text only: the HTML was read from a visited page.
    return (
      <pre className="max-h-40 overflow-auto rounded bg-muted px-2 py-1.5 font-mono text-[11px] break-words whitespace-pre-wrap">
        {change.after}
      </pre>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
      <ChangeValue value={change.before} isStyle={change.kind === "style"} />
      {/* One unit, so the arrow wraps with the value it points at. */}
      <span className="inline-flex min-w-0 items-center gap-1.5">
        <ArrowRight
          className="size-3 shrink-0 text-muted-foreground"
          aria-hidden
        />
        <span className="sr-only">becomes</span>
        <ChangeValue value={change.after} isStyle={change.kind === "style"} />
      </span>
    </div>
  );
}

type ChangeValueProps = {
  value: string | null;
  isStyle: boolean;
};

function ChangeValue({ value, isStyle }: ChangeValueProps) {
  if (value === null || value.trim() === "") {
    return (
      <span className="text-muted-foreground">
        {value === null ? "None" : "Empty"}
      </span>
    );
  }
  if (!isStyle) return <span className="min-w-0 break-words">{value}</span>;
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      {isCssColor(value) && (
        <span
          className="size-3 shrink-0 rounded-[3px] border"
          style={{ backgroundColor: value }}
          aria-hidden
        />
      )}
      <code className="min-w-0 font-mono text-[11px] break-words">{value}</code>
    </span>
  );
}
