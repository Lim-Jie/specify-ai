type GuidePageProps = {
  title: string;
  /** Who runs Specify in this guide, and what Claude runs on. */
  intro: React.ReactNode;
  children: React.ReactNode;
};

export function GuidePage({ title, intro, children }: GuidePageProps) {
  return (
    <div className="flex max-w-3xl flex-col gap-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="text-sm text-muted-foreground">{intro}</p>
      </header>
      {children}
    </div>
  );
}
