"use client";

import * as React from "react";
import { CarFront, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export interface HeroTabsProps {
  /** The search form, server-rendered so it can carry the city list. */
  find: React.ReactNode;
  sell: React.ReactNode;
}

const TABS = [
  { id: "find", label: "Find a part", Icon: Search },
  { id: "sell", label: "Sell a vehicle", Icon: CarFront },
] as const;

/**
 * Find / Sell switcher on the landing page. Both panels sit in the same grid cell,
 * so the card is always as tall as the taller one and switching never shifts the
 * page. The inactive panel is invisible and inert rather than removed.
 */
export function HeroTabs({ find, sell }: HeroTabsProps) {
  const [active, setActive] = React.useState<(typeof TABS)[number]["id"]>("find");
  const activeIndex = TABS.findIndex((tab) => tab.id === active);

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = active === "find" ? "sell" : "find";
    setActive(next);
    document.getElementById(`hero-tab-${next}`)?.focus();
  }

  return (
    <div className="border border-foreground/15 bg-background/70 shadow-2xl shadow-foreground/10 backdrop-blur-xl">
      <div
        role="tablist"
        aria-label="What do you want to do?"
        className="relative grid grid-cols-2 border-b border-foreground/10"
        onKeyDown={onKeyDown}
      >
        {/* Lime bar that slides under the selected tab. */}
        <span
          aria-hidden="true"
          className="absolute -bottom-px left-0 h-0.5 w-1/2 bg-primary transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ transform: `translateX(${activeIndex * 100}%)` }}
        />
        {TABS.map(({ id, label, Icon }, i) => {
          const selected = active === id;
          return (
            <button
              key={id}
              id={`hero-tab-${id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`hero-panel-${id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(id)}
              className={cn(
                "flex items-center gap-3 px-4 py-3.5 text-left font-mono text-xs tracking-[0.12em] uppercase transition-colors duration-200 outline-none focus-visible:bg-foreground/[0.05] sm:px-5",
                i === 1 && "border-l border-foreground/10",
                selected ? "text-foreground" : "text-muted-foreground hover:bg-foreground/[0.03] hover:text-foreground"
              )}
            >
              <span className={cn("transition-colors", selected ? "text-primary" : "text-muted-foreground/60")}>0{i + 1}</span>
              <Icon className="size-4 opacity-70" aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>

      <div className="grid">
        {TABS.map(({ id }) => {
          const selected = active === id;
          return (
            <div
              key={id}
              id={`hero-panel-${id}`}
              role="tabpanel"
              aria-labelledby={`hero-tab-${id}`}
              aria-hidden={!selected}
              inert={!selected}
              className={cn(
                "col-start-1 row-start-1 p-4 transition-[opacity,transform] duration-300 ease-out sm:p-5",
                selected ? "translate-y-0 opacity-100" : "pointer-events-none invisible translate-y-1 opacity-0"
              )}
            >
              {id === "find" ? find : sell}
            </div>
          );
        })}
      </div>
    </div>
  );
}
