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
      className="flex h-9 w-fit items-center rounded-lg bg-muted p-[3px]"
    >
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          aria-current={link.href === current ? "page" : undefined}
          className="flex h-[calc(100%-1px)] items-center rounded-md border border-transparent px-2 text-sm font-medium whitespace-nowrap text-foreground outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-[current=page]:bg-background dark:text-muted-foreground dark:aria-[current=page]:border-input dark:aria-[current=page]:bg-input/30 dark:aria-[current=page]:text-foreground"
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
