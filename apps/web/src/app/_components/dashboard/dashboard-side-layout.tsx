type DashboardSideLayoutProps = {
  side: React.ReactNode;
  children: React.ReactNode;
};

/** A page with a narrow column on the right, which comes first on a phone. */
export function DashboardSideLayout({
  side,
  children,
}: DashboardSideLayoutProps) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="min-w-0 lg:order-last">{side}</div>
      <div className="flex min-w-0 flex-col gap-6">{children}</div>
    </div>
  );
}
