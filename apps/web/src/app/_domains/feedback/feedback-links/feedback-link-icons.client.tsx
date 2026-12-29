"use client";

import { GithubIcon } from "@workspace/ui/components/icons/github-icon";
import { JiraIcon } from "@workspace/ui/components/icons/jira-icon";
import { LinearIcon } from "@workspace/ui/components/icons/linear-icon";
import { TrelloIcon } from "@workspace/ui/components/icons/trello-icon";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover";
import { cn } from "@workspace/ui/lib/utils";
import {
  type LinkedService,
  readLinkedItems,
  stackLinkedItems,
} from "../_helpers/linked-item";
import { GitHubItemName } from "./github-item-name";
import { useHoverPopover } from "./use-hover-popover";

// The brand colours of the icons in the UI kit, behind a white logo.
const SERVICES = {
  // Its mark is black on white or white on black, so it follows the theme.
  github: {
    name: "GitHub",
    icon: GithubIcon,
    className: "bg-foreground text-background",
  },
  jira: { name: "Jira", icon: JiraIcon, className: "bg-[#2684FF] text-white" },
  linear: {
    name: "Linear",
    icon: LinearIcon,
    className: "bg-[#5E6AD2] text-white",
  },
  trello: {
    name: "Trello",
    icon: TrelloIcon,
    className: "bg-[#0052CC] text-white",
  },
};

const CIRCLE_CLASS_NAME =
  "flex h-5.5 min-w-5.5 shrink-0 items-center justify-center rounded-full";
// Each one overlaps the one before it by 4px, which is cut out around it 2px
// wider: a thin gap that shows the card, selected or not.
const STACKED_CLASS_NAME =
  "-ml-1 first:ml-0 not-last:mask-[radial-gradient(circle_0.8125rem_at_1.8125rem,transparent_97%,black)]";

type FeedbackLinkIconsProps = {
  feedback: Parameters<typeof readLinkedItems>[0] & { ticketId: string };
};

/** Where else a Feedback lives: its services as a stack of circles, which opens the links. */
export function FeedbackLinkIcons({ feedback }: FeedbackLinkIconsProps) {
  const { popoverProps, triggerProps, contentProps } = useHoverPopover();
  const items = readLinkedItems(feedback);
  if (items.length === 0) return null;

  const { services, circles, restCount } = stackLinkedItems(items);
  const count = items.length === 1 ? "1 link" : `${items.length} links`;
  const names = services.map((service) => SERVICES[service].name).join(", ");

  return (
    <Popover {...popoverProps}>
      <PopoverTrigger
        {...triggerProps}
        aria-label={`${count} of ${feedback.ticketId}: ${names}`}
        // The circles are small, so the area around them counts as well.
        className="relative flex cursor-pointer items-center rounded-full outline-none after:absolute after:-inset-2 focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {circles.map((service) => (
          <ServiceCircle
            key={service}
            service={service}
            className={STACKED_CLASS_NAME}
          />
        ))}
        {restCount > 0 && (
          <span
            className={cn(
              CIRCLE_CLASS_NAME,
              STACKED_CLASS_NAME,
              "border bg-muted px-0.75 text-[10px] font-medium text-foreground tabular-nums",
            )}
          >
            +{restCount}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent
        {...contentProps}
        side="top"
        align="end"
        collisionPadding={8}
        className="max-h-72 w-auto max-w-(--radix-popover-content-available-width) overflow-y-auto p-1"
        aria-label={`Links of ${feedback.ticketId}`}
      >
        <ul>
          {items.map(({ service, key, url, label, kind }) => (
            <li key={key}>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent focus-visible:bg-accent"
              >
                <ServiceCircle service={service} />
                {service === "github" ? (
                  <GitHubItemName label={label} />
                ) : (
                  <span className="truncate">{label}</span>
                )}
                {kind && (
                  <span className="ml-auto shrink-0 pl-4 text-xs text-muted-foreground">
                    {kind}
                  </span>
                )}
              </a>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

type ServiceCircleProps = {
  service: LinkedService;
  className?: string;
};

function ServiceCircle({ service, className }: ServiceCircleProps) {
  const { icon: Icon, className: colorClassName } = SERVICES[service];
  return (
    <span
      aria-hidden
      className={cn(CIRCLE_CLASS_NAME, colorClassName, className)}
    >
      <Icon className="size-3" />
    </span>
  );
}
