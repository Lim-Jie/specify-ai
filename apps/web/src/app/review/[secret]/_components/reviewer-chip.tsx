type ReviewerChipProps = {
  name: string | null;
};

// The Reviewer has no account: before the first comment there is nothing to
// show but the promise that a name will be asked.
export function ReviewerChip({ name }: ReviewerChipProps) {
  return (
    <span className="text-sm text-muted-foreground">
      {name ? (
        <>
          Commenting as{" "}
          <span className="font-medium text-foreground">{name}</span>
        </>
      ) : (
        "You pick a name with your first comment."
      )}
    </span>
  );
}
