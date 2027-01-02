/** A link inside the text of a guide, told from it by more than its colour. */
export const GUIDE_LINK =
  "text-foreground underline decoration-foreground/40 underline-offset-4 hover:decoration-foreground";

/** Puts what is not a step in the column beside the names of a guide. */
export const GUIDE_COLUMN = "max-w-3xl lg:ml-[calc((100%+2rem)/3)]";

type GuideSectionProps = {
  title: string;
  children: React.ReactNode;
};

/**
 * One part of a guide, such as setting up a server or adding Specify to a site.
 * Its name stays at the top of the window until the next one takes its place,
 * so nothing around it may set `overflow`.
 */
export function GuideSection({ title, children }: GuideSectionProps) {
  return (
    // Beside the name comes what is not a step: the names of steps need its column.
    <section className="flex flex-col gap-6 lg:[&>h2+:not(ol)]:-mt-16.5">
      <h2 className="sticky top-0 z-20 bg-background py-2 text-xl font-semibold lg:w-1/3 lg:pt-4 lg:pb-3">
        {title}
      </h2>
      {children}
    </section>
  );
}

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
  /** What the step looks like, or what to run. */
  children?: React.ReactNode;
};

/** One step, whose name stays under that of its section while it is on screen. */
export function GuideStep({ title, sentence, children }: GuideStepProps) {
  return (
    <li className="[counter-increment:step] lg:grid lg:grid-cols-3 lg:gap-8">
      {/* Below lg this box is not there, so the name can stick for the whole step. */}
      <div className="contents lg:sticky lg:top-13.5 lg:block lg:self-start">
        <h3 className="sticky top-10.5 z-10 flex items-center gap-3 bg-background py-2 text-base font-medium before:flex before:size-7 before:shrink-0 before:items-center before:justify-center before:rounded-full before:border before:border-border before:text-sm before:tabular-nums before:content-[counter(step)] lg:static lg:py-0">
          {title}
        </h3>
        {sentence && (
          <p className="text-sm text-muted-foreground sm:pl-10 lg:mt-1">
            {sentence}
          </p>
        )}
      </div>
      <div className="mt-3 flex max-w-3xl flex-col gap-3 sm:pl-10 lg:col-span-2 lg:mt-0 lg:pl-0">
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
    <dl className="divide-y text-base">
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
    <code className="rounded-sm bg-muted px-1 py-0.5 font-mono text-[0.9em] whitespace-nowrap text-foreground">
      {children}
    </code>
  );
}
