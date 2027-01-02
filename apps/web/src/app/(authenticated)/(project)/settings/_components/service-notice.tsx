import { Button } from "@workspace/ui/components/button";

type ServiceNoticeProps = {
  href: "/integrations" | "/account/billing";
  /** What the link says, such as "Go to integrations". */
  action: string;
  children: React.ReactNode;
};

/** What stands in the way of linking a service, and the page to solve it on. */
export function ServiceNotice({ href, action, children }: ServiceNoticeProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <p className="min-w-0 flex-1 basis-56 text-sm text-muted-foreground">
        {children}
      </p>
      <Button variant="outline" size="sm" asChild>
        <a href={href}>{action}</a>
      </Button>
    </div>
  );
}
