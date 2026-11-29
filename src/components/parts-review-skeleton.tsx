"use client";

import { useEffect, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";

// Shown while the AI drafts the parts list (#38): the shape of the review screen
// that's coming, plus progress copy that changes if it takes a while, so ~10–20s of
// waiting doesn't look frozen.
const STAGES = [
  { after: 0, text: "Reading the vehicle details…" },
  { after: 4, text: "Drafting a parts list for this vehicle…" },
  { after: 12, text: "Estimating prices and fit years…" },
  { after: 25, text: "Still working. Busy AI servers can take up to a minute." },
];

export function PartsReviewSkeleton({ waiting = true }: { waiting?: boolean }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [waiting]);
  const stage = [...STAGES].reverse().find((s) => seconds >= s.after) ?? STAGES[0];

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 pt-10 pb-16 sm:pt-14" aria-busy="true">
      <div className="h-6 w-72 max-w-full animate-pulse rounded-full bg-muted" />

      <div className="space-y-3 pt-2">
        <div className="h-11 w-80 max-w-full animate-pulse rounded-lg bg-muted" />
        <div className="h-5 w-[28rem] max-w-full animate-pulse rounded bg-muted" />
      </div>

      {waiting && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-ai/30 bg-ai-muted px-4 py-3 text-sm text-ai"
        >
          <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
          <Sparkles className="size-4 shrink-0" aria-hidden="true" />
          <span>{stage.text}</span>
        </div>
      )}

      <div className="divide-y divide-foreground/10 overflow-hidden rounded-2xl border border-foreground/10 bg-card/70">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3.5">
            <div className="size-6 shrink-0 animate-pulse rounded-md bg-muted" />
            <div className="hidden size-10 shrink-0 animate-pulse rounded-xl bg-muted sm:block" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-4 w-3/4 animate-pulse rounded bg-muted sm:w-1/2" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-muted sm:w-1/3" />
            </div>
            <div className="hidden h-9 w-32 shrink-0 animate-pulse rounded-lg bg-muted sm:block" />
            <div className="h-9 w-24 shrink-0 animate-pulse rounded-lg bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
