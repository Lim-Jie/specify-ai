import { cn } from "@workspace/ui/lib/utils";
import type { BreadcrumbItem } from "./breadcrumb-provider.client";
import { DashboardPageHeader } from "./dashboard-page-header";
import { PageBreadcrumbs } from "./page-breadcrumbs.client";

const WIDTH_CLASS_NAMES = {
  content: "max-w-300",
  settings: "max-w-260",
  full: "max-w-none",
};

type DashboardPageContentProps = {
  title?: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  /** Lists and overviews are 1200px wide, settings 1040px, a board all of it. */
  width?: keyof typeof WIDTH_CLASS_NAMES;
  children: React.ReactNode;
  breadcrumbs: BreadcrumbItem[];
};

export function DashboardPageContent({
  title,
  description,
  actions,
  width = "content",
  children,
  breadcrumbs,
}: DashboardPageContentProps) {
  return (
    <div className={cn("mx-auto w-full", WIDTH_CLASS_NAMES[width])}>
      <PageBreadcrumbs items={breadcrumbs} />

      {title && (
        <DashboardPageHeader
          title={title}
          description={description}
          actions={actions}
        />
      )}

      {children}
    </div>
  );
}
