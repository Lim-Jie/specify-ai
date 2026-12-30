/** Follows the name of what the voice assistant cannot work without. */
export function RequiredMark() {
  return (
    <>
      <span aria-hidden className="text-destructive">
        *
      </span>
      <span className="sr-only">(required)</span>
    </>
  );
}
