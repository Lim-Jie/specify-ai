"use client";

type BrowserWindowProps = {
  /** What its address field holds. */
  address: React.ReactNode;
  children: React.ReactNode;
};

/** A browser, drawn small, so that it is clear whose page is on screen. */
export function BrowserWindow({ address, children }: BrowserWindowProps) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-md border bg-background shadow-sm">
      <div className="flex items-center gap-3 border-b bg-sidebar px-3 py-1.5">
        <span className="flex gap-1.5">
          <span className="size-2 rounded-full bg-border" />
          <span className="size-2 rounded-full bg-border" />
          <span className="size-2 rounded-full bg-border" />
        </span>
        <span
          data-target="address"
          className="relative flex h-6 min-w-0 flex-1 items-center rounded-md border bg-background px-2.5"
        >
          {address}
        </span>
      </div>
      <div className="relative min-h-0 flex-1">{children}</div>
    </div>
  );
}
