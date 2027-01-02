type DashboardPanelProps = {
  title: string;
  children: React.ReactNode;
};

export function DashboardPanel({ title, children }: DashboardPanelProps) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border bg-card p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}
