"use client";

import { Button } from "@workspace/ui/components/button";
import { X } from "lucide-react";

type AttachedLinkRowProps = {
  icon: React.ReactNode;
  name: React.ReactNode;
  url: string;
  /** The name in words, for the button that removes it. */
  label: string;
  disabled: boolean;
  onRemove: () => void;
};

/** An item of another tool attached to a Feedback, and a button to detach it. */
export function AttachedLinkRow({
  icon,
  name,
  url,
  label,
  disabled,
  onRemove,
}: AttachedLinkRowProps) {
  return (
    <div className="flex items-center justify-between gap-1">
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        {icon}
        {name}
      </a>
      <Button
        variant="ghost"
        size="icon"
        className="size-6 shrink-0 text-muted-foreground"
        aria-label={`Remove the link to ${label}`}
        disabled={disabled}
        onClick={onRemove}
      >
        <X className="size-3.5" />
      </Button>
    </div>
  );
}
