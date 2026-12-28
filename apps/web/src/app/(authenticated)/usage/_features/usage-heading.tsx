import { Skeleton } from "@workspace/ui/components/skeleton";

type UsageHeadingProps = {
  /** Undefined while it loads. */
  name: string | undefined;
  description: string;
};

/** Whose usage follows: the page has that of a Project and of the Organization. */
export function UsageHeading({ name, description }: UsageHeadingProps) {
  return (
    <div className="flex flex-col gap-1">
      {name === undefined ? (
        <Skeleton className="h-6 w-40" />
      ) : (
        <h2 className="font-semibold">{name}</h2>
      )}
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}
