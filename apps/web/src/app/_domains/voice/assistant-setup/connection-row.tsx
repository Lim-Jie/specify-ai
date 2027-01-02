import { Badge } from "@workspace/ui/components/badge";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@workspace/ui/components/item";
import { cn } from "@workspace/ui/lib/utils";
import type { ReactNode } from "react";

type ConnectionRowProps = {
  /** The mark of a provider, when it has one. */
  icon?: ReactNode;
  title: string;
  /** Such as `Max`. */
  plan?: string | null;
  isInUse?: boolean;
  description: ReactNode;
  actions?: ReactNode;
  /** Below the text, such as what is left to do. */
  children?: ReactNode;
};

/** One way to run the assistant, or to let it listen, and its state. */
export function ConnectionRow({
  icon,
  title,
  plan,
  isInUse = false,
  description,
  actions,
  children,
}: ConnectionRowProps) {
  return (
    <div role="listitem" className="flex flex-col gap-3">
      <Item className="items-start gap-x-3 gap-y-3 p-0">
        {icon && <ItemMedia className="[&_svg]:size-5">{icon}</ItemMedia>}
        <ItemContent className="min-w-0">
          <ItemTitle className="flex-wrap">
            {title}
            {plan && <Badge variant="secondary">{plan}</Badge>}
            {isInUse && <Badge>In use</Badge>}
          </ItemTitle>
          <ItemDescription className="line-clamp-none text-pretty">
            {description}
          </ItemDescription>
        </ItemContent>
        {/* On a phone they get a line of their own, under the text. */}
        {actions && (
          <ItemActions
            className={cn(
              "basis-full flex-wrap sm:basis-auto sm:pl-0",
              icon && "pl-8",
            )}
          >
            {actions}
          </ItemActions>
        )}
      </Item>
      {children && (
        <div className={cn("flex flex-col gap-3", icon && "pl-8")}>
          {children}
        </div>
      )}
    </div>
  );
}
