type GuidePageProps = {
  /** Who runs Specify in this guide, and what the voice assistant runs on. */
  intro: React.ReactNode;
  children: React.ReactNode;
};

export function GuidePage({ intro, children }: GuidePageProps) {
  return (
    // The margin keeps what the keyboard moves to clear of the names at the top.
    <div className="flex flex-col gap-8 [&_:is(a,button,[tabindex])]:scroll-mt-28">
      <p className="max-w-3xl text-base text-muted-foreground">{intro}</p>
      {children}
    </div>
  );
}
