type KeyHelpProps = {
  url: string;
  /** Whoever gives out the key. */
  name: string;
};

/** Where to make a key, and what happens with it. */
export function KeyHelp({ url, name }: KeyHelpProps) {
  return (
    <>
      Create one at{" "}
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="underline underline-offset-4 hover:text-foreground"
      >
        {name}
        <span className="sr-only"> (in a new tab)</span>
      </a>
      . It is checked, then stored encrypted.
    </>
  );
}
