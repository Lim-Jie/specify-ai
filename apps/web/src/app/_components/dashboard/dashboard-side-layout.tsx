type DashboardSideLayoutProps = {
  side: React.ReactNode;
  /** Where the column goes on a phone, which has room for one. */
  sideOnPhone?: "above" | "below";
  children: React.ReactNode;
};

/** A page with a narrow column on the right. */
export function DashboardSideLayout({
  side,
  sideOnPhone = "above",
  children,
}: DashboardSideLayoutProps) {
  const column = <div className="min-w-0 lg:order-last">{side}</div>;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      {sideOnPhone === "above" && column}
      <div className="flex min-w-0 flex-col gap-6">{children}</div>
      {sideOnPhone === "below" && column}
    </div>
  );
}
