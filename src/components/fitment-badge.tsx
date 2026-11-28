import * as React from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type FitmentStatus = "likely_compatible" | "check_fitment";

export interface FitmentBadgeProps {
  status: FitmentStatus;
  fitLabel?: string;
  className?: string;
}

export function FitmentBadge({
  status,
  fitLabel,
  className,
}: FitmentBadgeProps) {
  const isCompatible = status === "likely_compatible";

  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1 font-medium tracking-normal",
        isCompatible
          ? "border-primary/25 bg-primary/10 text-primary"
          : "border-ai/30 bg-ai-muted text-ai",
        className
      )}
    >
      {isCompatible ? (
        <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{isCompatible ? "Likely compatible" : "Check fitment"}</span>
      {fitLabel && (
        <span className="opacity-80">· {fitLabel}</span>
      )}
    </Badge>
  );
}

export function LikelyCompatibleBadge(
  props: Omit<FitmentBadgeProps, "status">
) {
  return <FitmentBadge status="likely_compatible" {...props} />;
}

export function CheckFitmentBadge(
  props: Omit<FitmentBadgeProps, "status">
) {
  return <FitmentBadge status="check_fitment" {...props} />;
}