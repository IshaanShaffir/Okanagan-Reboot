import { Fragment, type CSSProperties } from "react";
import { MapPin } from "lucide-react";

const LINES = [
  ["Used", "parts."],
  ["Found", "nearby."],
];

// Delay (ms) between letters, and before the pin drops in after the last one.
const STAGGER = 38;
const START = 150;

/**
 * The landing headline. Letters rise one by one out of a mask, a rule draws itself
 * under "nearby." and a map pin drops onto the end of it. Hovering ripples the
 * letters. Real text with real spaces, so it reads and copies as "Used parts. Found
 * nearby." Everything collapses to the final frame under prefers-reduced-motion.
 */
export function HeroHeadline({ className }: { className?: string }) {
  let index = 0;
  const total = LINES.flat().join("").length;
  const after = START + total * STAGGER;

  return (
    <h1 className={`group/headline font-display ${className ?? ""}`}>
      {LINES.map((words, line) => (
        <span key={line} className="block">
          {words.map((word, w) => {
            const last = line === LINES.length - 1 && w === words.length - 1;
            return (
              <Fragment key={word}>
                {w > 0 && " "}
                <span className={`relative inline-block whitespace-nowrap ${line === 1 ? "text-primary" : ""}`}>
                  {[...word].map((char, c) => {
                    const i = index++;
                    return (
                      // Each letter is masked by its own box so it appears to rise out of the baseline.
                      <span key={c} className="-mb-[0.12em] inline-block overflow-hidden pb-[0.12em] align-bottom">
                        <span
                          className="animate-char-rise inline-block transition-transform duration-300 ease-out group-hover/headline:-translate-y-[0.06em]"
                          style={{ "--i": i, animationDelay: `${START + i * STAGGER}ms`, transitionDelay: `${i * 18}ms` } as CSSProperties}
                        >
                          {char}
                        </span>
                      </span>
                    );
                  })}

                  {last && (
                    <>
                      <span
                        aria-hidden="true"
                        className="animate-draw absolute right-[0.35em] -bottom-[0.1em] left-0 h-[0.06em] bg-primary/30"
                        style={{ animationDelay: `${after}ms` }}
                      />
                      <span
                        aria-hidden="true"
                        className="absolute -top-[0.18em] -right-[0.42em] flex flex-col items-center"
                      >
                        <MapPin
                          className="animate-pin-drop size-[0.42em] fill-primary text-background"
                          strokeWidth={1.6}
                          style={{ animationDelay: `${after + 150}ms` }}
                        />
                        <span
                          className="animate-pin-pulse -mt-[0.04em] h-[0.06em] w-[0.22em] rounded-[50%] bg-primary/40"
                          style={{ animationDelay: `${after + 650}ms` }}
                        />
                      </span>
                    </>
                  )}
                </span>
              </Fragment>
            );
          })}
          {/* Lines are blocks; a real space keeps the text "Used parts. Found nearby." */}
          {line < LINES.length - 1 && " "}
        </span>
      ))}
    </h1>
  );
}
