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

export function HeroTabs({ find, sell }: HeroTabsProps) {
  const [active, setActive] = React.useState<(typeof TABS)[number]["id"]>("find");

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = active === "find" ? "sell" : "find";
    setActive(next);
    document.getElementById(`hero-tab-${next}`)?.focus();
  }

  return (
    <div className="max-w-2xl">
      <div role="tablist" aria-label="What do you want to do?" className="flex" onKeyDown={onKeyDown}>
        {TABS.map(({ id, label, Icon }) => {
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
                "relative -mb-px flex items-center gap-2.5 rounded-t-xl border border-b-0 px-5 py-3.5 text-[15px] font-medium transition-colors",
                selected
                  ? "border-foreground/15 bg-card/90 text-foreground backdrop-blur-md after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary"
                  : "border-transparent text-foreground/75 hover:text-foreground"
              )}
            >
              <Icon className={cn("size-5", selected && "text-primary")} aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>
      {TABS.map(({ id }) => (
        <div
          key={id}
          id={`hero-panel-${id}`}
          role="tabpanel"
          aria-labelledby={`hero-tab-${id}`}
          hidden={active !== id}
          className="rounded-b-xl rounded-tr-xl border border-foreground/15 bg-card/80 p-4 shadow-2xl shadow-black/40 backdrop-blur-md sm:p-5"
        >
          {id === "find" ? find : sell}
        </div>
      ))}
    </div>
  );
}
