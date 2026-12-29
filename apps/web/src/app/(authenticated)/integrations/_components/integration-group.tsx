import type { ReactNode } from "react";

type IntegrationGroupProps = {
  /** For a link to the group, as `#id`. */
  id: string;
  title: string;
  description: ReactNode;
  children: ReactNode;
};

/** Integrations of one kind, under a heading that says what they have in common. */
export function IntegrationGroup({
  id,
  title,
  description,
  children,
}: IntegrationGroupProps) {
  const headingId = `${id}-heading`;

  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className="flex scroll-mt-20 flex-col gap-10"
    >
      <div className="border-b pb-4">
        <h2 id={headingId} className="text-2xl font-bold">
          {title}
        </h2>
        <p className="mt-2 max-w-prose text-sm text-muted-foreground">
          {description}
        </p>
      </div>
      {children}
    </section>
  );
}
