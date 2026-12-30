type GuidePageProps = {
  title: string;
  /** Who runs Specify in this guide, and what the voice assistant runs on. */
  intro: React.ReactNode;
  children: React.ReactNode;
};

export function GuidePage({ title, intro, children }: GuidePageProps) {
  return (
    // The margin keeps what the keyboard moves to clear of the names at the top.
    <div className="flex flex-col gap-12 [&_:is(a,button,[tabindex])]:scroll-mt-28">
      <header className="grid gap-2 lg:grid-cols-3 lg:gap-8">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="max-w-3xl text-sm text-muted-foreground lg:col-span-2 lg:pt-1.5">
          {intro}
        </p>
      </header>
      {children}
    </div>
  );
}
