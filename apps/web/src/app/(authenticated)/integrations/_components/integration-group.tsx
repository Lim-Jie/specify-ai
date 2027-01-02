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
      className="flex scroll-mt-20 flex-col gap-4"
    >
      <div className="flex max-w-2xl flex-col gap-1">
        <h2 id={headingId} className="text-xl font-semibold">
          {title}
        </h2>
        <p className="text-base text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}
