import { Badge } from "@workspace/ui/components/badge";
import { cn } from "@workspace/ui/lib/utils";
import { Check } from "lucide-react";
import * as React from "react";
import type { PlanFeature } from "../_helpers/subscription-plans";

type PlanCardProps = {
  title: string;
  description: string;
  price: number;
  badge?: string;
  freeTrialDays?: number;
  features: PlanFeature[];
  children: React.ReactNode;
  variant?: "default" | "highlighted";
  isAnnual?: boolean;
};

export function PlanCard({
  title,
  description,
  price,
  badge,
  freeTrialDays,
  features,
  children,
  variant = "default",
  isAnnual = false,
}: PlanCardProps) {
  const isHighlighted = variant === "highlighted";

  return (
    <div
      className={cn(
        "flex flex-col gap-6 rounded-xl border bg-card p-6",
        isHighlighted && "border-primary/40",
      )}
    >
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-xl font-semibold capitalize">{title}</h3>
          {badge && <Badge>{badge}</Badge>}
        </div>
        <p className="text-base text-muted-foreground">{description}</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <p className="flex items-baseline gap-1.5">
          <span className="text-3xl font-semibold tabular-nums">${price}</span>
          <span className="text-base text-muted-foreground">
            /{isAnnual ? "year" : "month"}
          </span>
        </p>
        {freeTrialDays && (
          <p className="text-sm text-muted-foreground">
            {freeTrialDays}-day free trial, no commitment
          </p>
        )}
      </div>

      {children}

      <ul className="flex flex-col gap-2.5 border-t pt-6">
        {features.map((feature) => (
          <li
            key={feature.id}
            className={cn(
              "flex items-start gap-2.5 text-base",
              feature.highlighted ? "font-medium" : "text-muted-foreground",
            )}
          >
            <Check
              aria-hidden
              className="mt-1 size-4 shrink-0 text-foreground"
            />
            {feature.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
