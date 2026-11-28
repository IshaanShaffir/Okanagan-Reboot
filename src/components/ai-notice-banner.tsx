import * as React from "react";
import { AlertTriangle, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export interface AiNoticeBannerProps {
  title?: string;
  description?: string;
  variant?: "banner" | "compact";
  actions?: React.ReactNode;
  className?: string;
}

export function AiNoticeBanner({
  title = "AI-suggested, not verified",
  description = "Parts, fitment year ranges, and price estimates are AI-generated from the VIN. Inspect parts and verify compatibility before publishing or buying.",
  variant = "banner",
  actions,
  className,
}: AiNoticeBannerProps) {
  if (variant === "compact") {
    return (
      <div
        role="note"
        className={cn(
          "flex items-center gap-2 rounded-md border border-ai/30 bg-ai-muted px-3 py-2 text-xs text-ai",
          className
        )}
      >
        <Sparkles className="size-3.5 shrink-0" aria-hidden="true" />
        <p className="leading-snug">
          <span className="font-semibold">{title}.</span>{" "}
          {description && <span className="opacity-90">{description}</span>}
        </p>
      </div>
    );
  }

  return (
    <div
      role="status"
      className={cn(
        "flex flex-col gap-3 rounded-lg border border-ai/30 bg-ai-muted p-4 text-ai sm:flex-row sm:items-start sm:justify-between",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-ai/15">
          <AlertTriangle className="size-4 text-ai" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <p className="font-heading text-sm font-semibold leading-none tracking-tight">
            {title}
          </p>
          {description && (
            <p className="text-xs leading-relaxed opacity-90 sm:text-sm">
              {description}
            </p>
          )}
        </div>
      </div>
      {actions && (
        <div className="flex shrink-0 items-center gap-2 pl-10 sm:pl-0">
          {actions}
        </div>
      )}
    </div>
  );
}