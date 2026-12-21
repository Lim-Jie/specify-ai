/** A link inside the text of a guide, told from it by more than its colour. */
export const GUIDE_LINK =
  "text-foreground underline decoration-foreground/40 underline-offset-4 hover:decoration-foreground";

type GuideStepsProps = {
  children: React.ReactNode;
};

export function GuideSteps({ children }: GuideStepsProps) {
  return (
    <ol className="flex flex-col gap-10 [counter-reset:step]">{children}</ol>
  );
}

type GuideStepProps = {
  title: string;
  /** What to know about the step, in one sentence at most. */
  sentence?: React.ReactNode;
  /** What the step looks like. */
  children: React.ReactNode;
};

export function GuideStep({ title, sentence, children }: GuideStepProps) {
  return (
    <li className="[counter-increment:step]">
      <h2 className="flex items-center gap-3 text-base font-medium before:flex before:size-7 before:shrink-0 before:items-center before:justify-center before:rounded-full before:border before:text-xs before:tabular-nums before:content-[counter(step)]">
        {title}
      </h2>
      <div className="mt-2 flex flex-col gap-3 sm:pl-10">
        {sentence && (
          <p className="text-sm text-muted-foreground">{sentence}</p>
        )}
        {children}
      </div>
    </li>
  );
}

type GuideTermsProps = {
  terms: { term: string; description: React.ReactNode }[];
};

/** Names in one column and what they mean in the other. */
export function GuideTerms({ terms }: GuideTermsProps) {
  return (
    <dl className="divide-y text-sm">
      {terms.map(({ term, description }) => (
        <div
          key={term}
          className="grid grid-cols-[minmax(0,1fr)] gap-1 py-3 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-4"
        >
          <dt className="font-medium text-foreground">{term}</dt>
          <dd className="text-muted-foreground">{description}</dd>
        </div>
      ))}
    </dl>
  );
}

type CodeProps = {
  children: React.ReactNode;
};

export function Code({ children }: CodeProps) {
  return (
    <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em] whitespace-nowrap text-foreground">
      {children}
    </code>
  );
}
