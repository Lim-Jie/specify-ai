import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import { cn } from "@workspace/ui/lib/utils";
import type { ReactNode } from "react";

type DashboardSectionProps = {
  /** For a link to the section, as `#id`. */
  id?: string;
  /** 3 for a section that stands in a group with a heading of its own. */
  headingLevel?: 2 | 3;
  title: ReactNode;
  description?: ReactNode;
  cardTitle?: string;
  cardClassName?: string;
  children: ReactNode;
};

export function DashboardSection({
  id,
  headingLevel = 2,
  title,
  description,
  cardTitle,
  cardClassName,
  children,
}: DashboardSectionProps) {
  const Heading = headingLevel === 2 ? "h2" : "h3";

  return (
    <div id={id} className="grid scroll-mt-20 grid-cols-1 gap-8 lg:grid-cols-3">
      {/* Left Column - Section Info */}
      <div className="col-span-1">
        <div>
          <Heading
            className={cn(
              "text-foreground",
              headingLevel === 2
                ? "text-xl font-semibold"
                : "text-lg font-semibold",
            )}
          >
            {title}
          </Heading>
          {description && (
            <div className="mt-2 text-base text-muted-foreground">
              {description}
            </div>
          )}
        </div>
      </div>

      {/* Right Columns - Form Card */}
      <div className="col-span-2">
        <Card className={cn(cardClassName)}>
          {cardTitle && (
            <CardHeader className="sr-only">
              <CardTitle>{cardTitle}</CardTitle>
            </CardHeader>
          )}
          <CardContent>{children}</CardContent>
        </Card>
      </div>
    </div>
  );
}
