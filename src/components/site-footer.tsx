import Link from "next/link";
import { Logo } from "@/components/site-header";
import { PHOTO_CREDITS } from "@/lib/landing/photos";

const FOOTER_LINKS = [
  { href: "/search", label: "Find parts" },
  { href: "/sell", label: "Sell a vehicle" },
  { href: "/valuation", label: "Valuation" },
  { href: "/dashboard", label: "Your garage" },
  { href: "/inbox", label: "Inbox" },
];

const CITIES = ["Kelowna", "West Kelowna", "Lake Country", "Vernon", "Penticton", "Peachland"];

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-foreground/[0.06]">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-[1fr_auto_auto] sm:gap-16">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
            The used auto parts marketplace for the Okanagan. Giving automotive parts a second life.
          </p>
        </div>

        <nav aria-label="Footer" className="space-y-3">
          <p className="eyebrow text-muted-foreground">Marketplace</p>
          <ul className="space-y-2 text-sm">
            {FOOTER_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-foreground/80 transition-colors hover:text-foreground">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-3">
          <p className="eyebrow text-muted-foreground">Serving</p>
          <ul className="space-y-2 text-sm text-foreground/80">
            {CITIES.map((city) => (
              <li key={city}>{city}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-foreground/[0.06]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-muted-foreground">
          <p>
            PartCycle · Built for BCHacks · Photos via Wikimedia Commons
            {PHOTO_CREDITS.map((photo) => (
              <span key={photo.src}>
                {" · "}
                <a href={photo.sourceUrl} className="underline-offset-2 hover:underline" rel="noreferrer" target="_blank">
                  {photo.credit}
                </a>{" "}
                ({photo.license})
              </span>
            ))}
          </p>
          <p>No payments or shipping. Buyers and sellers arrange pickup directly.</p>
        </div>
      </div>
    </footer>
  );
}
