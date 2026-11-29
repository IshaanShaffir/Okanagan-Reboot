import Link from "next/link";
import { MapPin } from "lucide-react";
import { Logo } from "@/components/site-header";
import { PHOTO_CREDITS } from "@/lib/landing/photos";

const FOOTER_LINKS = [
  { href: "/search", label: "Find parts" },
  { href: "/sell", label: "Sell a vehicle" },
  { href: "/valuation", label: "Valuation" },
  { href: "/dashboard", label: "Your garage" },
];

const CITIES = ["Kelowna, BC", "West Kelowna", "Lake Country", "Vernon", "Penticton", "Peachland"];

export function SiteFooter() {
  return (
    <footer className="border-t border-foreground/10 bg-background">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 md:grid-cols-[auto_1fr_auto] md:items-center md:gap-12">
        <div className="space-y-1">
          <Logo />
          <p className="text-sm text-muted-foreground">Giving automotive parts a second life.</p>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm md:justify-center">
          {FOOTER_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="text-foreground/80 transition-colors hover:text-primary">
              {link.label}
            </Link>
          ))}
        </nav>

        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground md:max-w-72">
          <MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
          {CITIES.join(" · ")}
        </p>
      </div>

      <div className="border-t border-foreground/10">
        <p className="mx-auto max-w-6xl px-4 py-4 text-[11px] leading-relaxed text-muted-foreground/70">
          Photos via Wikimedia Commons:{" "}
          {PHOTO_CREDITS.map((photo, i) => (
            <span key={photo.src}>
              {i > 0 && " · "}
              <a href={photo.sourceUrl} className="underline-offset-2 hover:underline" rel="noreferrer" target="_blank">
                {photo.credit}
              </a>{" "}
              ({photo.license})
            </span>
          ))}
          ; others CC0.
        </p>
      </div>
    </footer>
  );
}
