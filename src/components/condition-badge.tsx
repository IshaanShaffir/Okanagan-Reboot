import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type PartCondition = "like_new" | "good" | "fair" | "for_parts";

const CONDITION_CONFIG: Record<
  PartCondition,
  { label: string; className: string; dotClassName: string }
> = {
  like_new: {
    label: "Like new",
    className:
      "border-primary/25 bg-primary/10 text-primary hover:bg-primary/15",
    dotClassName: "bg-primary",
  },
  good: {
    label: "Good",
    className:
      "border-emerald-600/20 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
    dotClassName: "bg-emerald-600 dark:bg-emerald-400",
  },
  fair: {
    label: "Fair",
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

function normalizeCondition(raw: string): PartCondition {
  const key = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (key === "like_new" || key === "mint" || key === "excellent") {
    return "like_new";
  }
  if (key === "fair" || key === "worn") {
    return "fair";
  }
  if (key === "for_parts" || key === "parts_only" || key === "damaged") {
    return "for_parts";
  }
  return "good";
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