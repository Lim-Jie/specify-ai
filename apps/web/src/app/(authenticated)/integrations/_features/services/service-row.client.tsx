"use client";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@workspace/ui/components/collapsible";
import { ItemMedia } from "@workspace/ui/components/item";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { cn } from "@workspace/ui/lib/utils";
import { ChevronDown, CircleAlert, CircleCheck } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { ServiceConnection } from "../../_helpers/service-connection";

type ServiceRowProps = {
  /** For a link to the row, as `#id`. */
  id: string;
  icon: ReactNode;
  name: string;
  /** What it does, in one line. */
  description: string;
  /** Null while it is not known, or could not be loaded. */
  connection: ServiceConnection | null;
  isLoading: boolean;
  /** Whether the person comes back from the page of this service. */
  isReturnedTo: boolean;
  /** Its settings, which are only loaded once the row is open. */
  children: ReactNode;
};

/**
 * One service, closed until somebody asks for it. It opens on its own where
 * there is something to read or to do: after a trip to the service, and when
 * its connection no longer works.
 */
export function ServiceRow({
  id,
  icon,
  name,
  description,
  connection,
  isLoading,
  isReturnedTo,
  children,
}: ServiceRowProps) {
  const row = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useState<boolean | null>(
    isReturnedTo ? true : null,
  );
  // Kept, so that the row stays open once the connection works again.
  if (chosen === null && connection?.needsAttention) setChosen(true);

  // The services come after what is required, so how the trip went would be out
  // of sight. Not before the page has its height.
  useEffect(() => {
    if (isReturnedTo && !isLoading) row.current?.scrollIntoView();
  }, [isReturnedTo, isLoading]);

  return (
    <Collapsible
      ref={row}
      id={id}
      open={chosen ?? false}
      onOpenChange={setChosen}
      className="scroll-mt-20 border-b last:border-b-0"
    >
      <h3>
        <CollapsibleTrigger className="group flex w-full items-center gap-4 p-4 text-left text-sm outline-none hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset">
          <ItemMedia variant="icon">{icon}</ItemMedia>
          <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <span className="flex min-w-0 flex-col gap-1">
              <span className="font-medium">{name}</span>
              <span className="text-muted-foreground">{description}</span>
            </span>
            {isLoading ? (
              <Skeleton className="h-5 w-24" />
            ) : (
              connection && <ConnectionLabel connection={connection} />
            )}
          </span>
          <ChevronDown
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180"
          />
        </CollapsibleTrigger>
      </h3>
      <CollapsibleContent>
        <div className="max-w-lg px-4 pt-2 pb-6 sm:ml-12">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}

type ConnectionLabelProps = {
  connection: ServiceConnection;
};

function ConnectionLabel({ connection }: ConnectionLabelProps) {
  const { isConnected, needsAttention, label } = connection;

  return (
    <span
      className={cn(
        "flex items-center gap-1.5",
        !isConnected && !needsAttention && "text-muted-foreground",
        needsAttention && "font-medium text-destructive",
      )}
    >
      {isConnected && (
        <CircleCheck aria-hidden className="size-4 text-success" />
      )}
      {needsAttention && <CircleAlert aria-hidden className="size-4" />}
      {label}
    </span>
  );
}
