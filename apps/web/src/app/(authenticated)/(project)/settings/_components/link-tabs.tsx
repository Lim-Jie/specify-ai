import type { Route } from "next";
import Link from "next/link";

type LinkTabsProps = {
  /** What the links choose between, for screen readers. */
  label: string;
  links: readonly { label: string; href: Route }[];
  /** The address of the link that is open. */
  current: string;
};

/** Links that look like the dashboard's tabs, for tabs that each have an address. */
export function LinkTabs({ label, links, current }: LinkTabsProps) {
  return (
    <nav
      aria-label={label}
      className="inline-flex h-10 w-fit items-center rounded-lg bg-muted p-1"
    >
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          aria-current={link.href === current ? "page" : undefined}
          className="inline-flex h-full items-center rounded-md border border-transparent px-3 text-base font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 aria-[current=page]:border-border aria-[current=page]:bg-background aria-[current=page]:text-foreground dark:aria-[current=page]:bg-input/60"
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
