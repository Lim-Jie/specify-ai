type TranscriptMarkProps = {
  mark: { kind: "day"; at: Date } | { kind: "page"; path: string };
};

/** Where the conversation moves to another page or goes past midnight. */
export function TranscriptMark({ mark }: TranscriptMarkProps) {
  return (
    <li className="truncate text-xs text-muted-foreground">
      {mark.kind === "day" ? (
        mark.at.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      ) : (
        <span className="font-mono">{mark.path}</span>
      )}
    </li>
  );
}
