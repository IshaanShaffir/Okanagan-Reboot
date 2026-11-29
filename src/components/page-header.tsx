import * as React from "react";
import { cn } from "@/lib/utils";

export interface PageHeaderProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  eyebrow?: string;
  actions?: React.ReactNode;
  className?: string;
}

/** The title block at the top of each app page, so they all line up and animate in the same way. */
export function PageHeader({ title, description, eyebrow, actions, className }: PageHeaderProps) {
  return (
    <div className={cn("mb-10 flex flex-col gap-4 border-b border-foreground/10 pb-8 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="animate-fade-up space-y-2">
        {eyebrow && (
          <p className="flex items-center gap-3 font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
            <span className="size-1.5 bg-primary" aria-hidden="true" />
            {eyebrow}
          </p>
        )}
        <h1 className="animate-blur-in font-display text-4xl sm:text-5xl">{title}</h1>
        {description && <p className="max-w-2xl text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="animate-fade-up flex shrink-0 gap-2 [animation-delay:80ms]">{actions}</div>}
    </div>
  );
}
