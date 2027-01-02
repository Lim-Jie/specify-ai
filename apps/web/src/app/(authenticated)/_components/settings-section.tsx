import { Alert, AlertDescription } from "@workspace/ui/components/alert";
import {
  FormDescription,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { cn } from "@workspace/ui/lib/utils";
import type { ReactNode } from "react";

/** What a setting is on the left, the setting itself on the right. */
const ROW = "grid gap-x-10 gap-y-3 p-5 md:grid-cols-2 md:px-6";

type SettingsSectionProps = {
  /** For a link to the section, as `#id`. */
  id?: string;
  /** 3 for a section that stands in a group with a heading of its own. */
  headingLevel?: 2 | 3;
  title: ReactNode;
  description?: ReactNode;
  /** What adds to the section, such as the button that creates a token. */
  action?: ReactNode;
  children: ReactNode;
};

/** A heading above settings that belong together, as wide as the page. */
export function SettingsSection({
  id,
  headingLevel = 2,
  title,
  description,
  action,
  children,
}: SettingsSectionProps) {
  const Heading = headingLevel === 2 ? "h2" : "h3";

  return (
    <section id={id} className="flex scroll-mt-20 flex-col gap-4">
      <div className="flex flex-col gap-x-8 gap-y-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex max-w-2xl min-w-0 flex-col gap-1">
          <Heading
            className={cn(
              "font-semibold",
              headingLevel === 2 ? "text-xl" : "text-lg",
            )}
          >
            {title}
          </Heading>
          {description && (
            <div className="text-base text-muted-foreground">{description}</div>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </section>
  );
}

type SettingsCardProps = {
  className?: string;
  children: ReactNode;
};

/** One frame, whose rows are told apart by a hairline. */
export function SettingsCard({ className, children }: SettingsCardProps) {
  return (
    <div
      className={cn(
        "divide-y rounded-xl border bg-card text-card-foreground",
        className,
      )}
    >
      {children}
    </div>
  );
}

type SettingsRowProps = {
  /** For a link to the row, as `#id`. */
  id?: string;
  /** A heading where the row is a part of its own, such as a service. */
  label: ReactNode;
  description?: ReactNode;
  children: ReactNode;
};

/** A row that is not a field of a form, such as a button or a picture. */
export function SettingsRow({
  id,
  label,
  description,
  children,
}: SettingsRowProps) {
  return (
    <div id={id} className={cn(ROW, "scroll-mt-20")}>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="text-base font-medium">{label}</div>
        {description && (
          <div className="text-sm text-muted-foreground">{description}</div>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-3">{children}</div>
    </div>
  );
}

type SettingsFieldProps = {
  label: ReactNode;
  description?: ReactNode;
  /** The input, in its `FormControl`. */
  children: ReactNode;
};

/** The row of a form field. It stands in a `FormField`. */
export function SettingsField({
  label,
  description,
  children,
}: SettingsFieldProps) {
  return (
    <FormItem className={ROW}>
      {/* The name is level with the text in the input. */}
      <div className="flex min-w-0 flex-col gap-1 md:pt-2">
        <FormLabel>{label}</FormLabel>
        {description && <FormDescription>{description}</FormDescription>}
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        {children}
        <FormMessage />
      </div>
    </FormItem>
  );
}

type SettingsActionRowProps = {
  /** What the button does, in a sentence. */
  children: ReactNode;
  action: ReactNode;
};

/** A row for one button that is not a setting, such as a deletion. */
export function SettingsActionRow({
  children,
  action,
}: SettingsActionRowProps) {
  return (
    <div className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center md:px-6">
      <p className="max-w-2xl text-base text-pretty text-muted-foreground">
        {children}
      </p>
      {action}
    </div>
  );
}

type SettingsFooterProps = {
  children: ReactNode;
};

/** The last row, with the button that saves the ones above it. */
export function SettingsFooter({ children }: SettingsFooterProps) {
  return (
    <div className="flex items-center justify-end gap-3 px-5 py-4 md:px-6">
      {children}
    </div>
  );
}

type SettingsMessageProps = {
  children: ReactNode;
};

/** A row for what went wrong or comes next, above the fields it is about. */
export function SettingsMessage({ children }: SettingsMessageProps) {
  return <div className="p-5 md:px-6">{children}</div>;
}

type SettingsFormErrorProps = {
  message: string | undefined;
};

/** Why saving a form failed, where it is not about one of its fields. */
export function SettingsFormError({ message }: SettingsFormErrorProps) {
  if (!message) return null;

  return (
    <SettingsMessage>
      <Alert variant="destructive">
        <AlertDescription>{message}</AlertDescription>
      </Alert>
    </SettingsMessage>
  );
}

type SettingsSkeletonProps = {
  /** How many fields there are. */
  rows: number;
  hasFooter?: boolean;
};

/** A card with fields, while what is in them loads. */
export function SettingsSkeleton({ rows, hasFooter }: SettingsSkeletonProps) {
  return (
    <SettingsCard>
      <SettingsRowsSkeleton rows={rows} hasFooter={hasFooter} />
    </SettingsCard>
  );
}

/** The fields alone, for a card that already shows a row. */
export function SettingsRowsSkeleton({
  rows,
  hasFooter = false,
}: SettingsSkeletonProps) {
  return (
    <>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className={ROW}>
          <Skeleton className="h-5 w-32 md:mt-2.5" />
          <Skeleton className="h-10 w-full" />
        </div>
      ))}
      {hasFooter && (
        <SettingsFooter>
          <Skeleton className="h-10 w-24" />
        </SettingsFooter>
      )}
    </>
  );
}
