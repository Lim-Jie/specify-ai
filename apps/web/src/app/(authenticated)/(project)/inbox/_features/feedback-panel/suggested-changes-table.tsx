import { ColorSwatch } from "@/app/_domains/feedback/_components/color-swatch";
import { isCssColor } from "@/app/_domains/feedback/_helpers/is-css-color";
import { readHtmlText } from "@/app/_domains/feedback/_helpers/read-html-text";
import {
  getSuggestedChangeName,
  type SuggestedChange,
} from "@/app/_domains/feedback/_helpers/suggested-changes";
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
  // On one element, the pictures above already show which.
  const hasSeveralElements =
    new Set(changes.map((change) => change.selector)).size > 1;

  return (
    <div className="rounded-md border">
      <Table className="table-fixed text-xs">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="h-8 w-2/5 px-3 text-xs text-muted-foreground">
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
                <p className="break-words">{getSuggestedChangeName(change)}</p>
                {hasSeveralElements && (
                  <p
                    className="truncate text-muted-foreground"
                    title={change.label}
                  >
                    {change.label}
                  </p>
                )}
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
    // Its HTML is in the copied Markdown, for whoever builds it.
    const text = readHtmlText(change.after);
    return text ? (
      <p className="line-clamp-3 break-words">{text}</p>
    ) : (
      <p className="text-muted-foreground">No text</p>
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
      {isCssColor(value) && <ColorSwatch color={value} />}
      <code className="min-w-0 font-mono text-[11px] break-words">{value}</code>
    </span>
  );
}
