type GitHubItemNameProps = {
  /** `owner/repository#number`. */
  label: string;
};

/** A GitHub item's name, which gives up its repository before its number. */
export function GitHubItemName({ label }: GitHubItemNameProps) {
  const [repository, number] = label.split("#");

  return (
    <span className="inline-flex min-w-0" title={label}>
      <span className="truncate">{repository}</span>
      <span className="shrink-0">#{number}</span>
    </span>
  );
}
