"use client";

import * as React from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface MobileNavProps {
  /** Server-rendered menu contents (links, account controls). */
  children: React.ReactNode;
  /** Shown on the closed menu button, e.g. an unread-messages dot. */
  indicator?: React.ReactNode;
}

/**
 * Phone/tablet header menu (#38). The desktop nav doesn't fit below `lg`, so this
 * collapses it behind a button. Closes when a link inside it is tapped, on Escape,
 * and on browser back/forward.
 */
export function MobileNav({ children, indicator }: MobileNavProps) {
  const [open, setOpen] = React.useState(false);

  // No usePathname() here: it would force a <Suspense> boundary around the header
  // under cacheComponents. Link taps close the menu (below); this covers the rest.
  React.useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    window.addEventListener("popstate", close);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", close);
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="relative"
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
        <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
        {!open && indicator}
      </Button>

      {open && (
        <div
          id="mobile-menu"
          className="absolute inset-x-0 top-full z-50 max-h-[calc(100dvh-4rem)] animate-in overflow-y-auto border-b bg-background/95 shadow-2xl shadow-foreground/10 backdrop-blur-xl duration-200 fade-in slide-in-from-top-2"
          onClick={(event) => {
            // Tapping a link to the page you're already on doesn't change the path.
            if ((event.target as HTMLElement).closest("a")) setOpen(false);
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}
