import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// Matches the DB `listing_condition` enum (supabase/migrations/*_init_schema.sql).
export type PartCondition = "new" | "used_good" | "used_fair" | "for_parts";

const CONDITION_CONFIG: Record<
  PartCondition,
  { label: string; className: string; dotClassName: string }
> = {
  new: {
    label: "New",
    className:
      "border-primary/25 bg-primary/10 text-primary hover:bg-primary/15",
    dotClassName: "bg-primary",
  },
  used_good: {
    label: "Used – good",
    className:
      "border-emerald-600/20 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
    dotClassName: "bg-emerald-600 dark:bg-emerald-400",
  },
  used_fair: {
    label: "Used – fair",
    className:
      "border-ai/25 bg-ai-muted text-ai",
    dotClassName: "bg-ai",
  },
  for_parts: {
    label: "For parts",
    className:
      "border-border bg-muted text-muted-foreground",
    dotClassName: "bg-muted-foreground",
  },
};

// Accepts the DB values plus loose aliases (older UI values, seed/AI wording).
// Anything unrecognised falls back to "used_good".
export function normalizeCondition(raw: string): PartCondition {
  const key = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (key === "new" || key === "like_new" || key === "mint" || key === "excellent") {
    return "new";
  }
  if (key === "used_fair" || key === "fair" || key === "worn") {
    return "used_fair";
  }
  if (key === "for_parts" || key === "parts_only" || key === "damaged") {
    return "for_parts";
  }
  return "used_good";
}

export interface ConditionBadgeProps {
  condition: PartCondition | (string & {});
  className?: string;
}

export function ConditionBadge({ condition, className }: ConditionBadgeProps) {
  const normalized = normalizeCondition(condition);
  const config = CONDITION_CONFIG[normalized];

  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1.5 font-medium tracking-normal",
        config.className,
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn("size-1.5 rounded-full", config.dotClassName)}
      />
      {config.label}
    </Badge>
  );
}