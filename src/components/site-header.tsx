import { cache, Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { RefreshCcw, User } from "lucide-react";
import { getCurrentProfile, getSessionUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getUnreadCount } from "@/lib/messaging/queries";
import { unreadBadge } from "@/lib/messaging/inbox";
import { Button } from "@/components/ui/button";
import { MobileNav } from "@/components/mobile-nav";
import { SignOutButton } from "@/components/sign-out-button";
import { cn } from "@/lib/utils";

const navLinks = [
  { href: "/search", label: "Find parts" },
  { href: "/sell", label: "Sell a vehicle" },
  { href: "/dashboard", label: "Your garage" },
  { href: "/valuation", label: "Valuation" },
  { href: "/inbox", label: "Inbox" },
];

const desktopLinkClass =
  "relative inline-flex items-center whitespace-nowrap px-3 py-1.5 font-mono text-[11px] tracking-[0.12em] text-muted-foreground uppercase transition-colors duration-200 after:absolute after:inset-x-3 after:-bottom-px after:h-px after:origin-left after:scale-x-0 after:bg-primary after:transition-transform after:duration-300 hover:text-foreground hover:after:scale-x-100";
const mobileLinkClass =
  "flex min-h-12 items-center rounded-lg px-3 text-base font-medium text-foreground transition-colors hover:bg-foreground/[0.05]";

// Unread messages for the signed-in user (#33). The desktop badge, the phone menu
// badge and the menu-button dot all read this; cache() makes it one query per render.
// The reply / mark-read server actions refresh() it.
const getUnread = cache(async (): Promise<number> => {
  await connection();
  const user = await getSessionUser();
  if (!user) return 0;
  try {
    return await getUnreadCount(await createClient(), user.id);
  } catch (error) {
    console.error("Failed to load the unread count", error);
    return 0;
  }
});

async function InboxUnreadBadge() {
  const count = await getUnread();
  const label = unreadBadge(count);
  if (!label) return null;
  return (
    <span
      className="ml-1.5 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-primary px-1 font-mono text-[10px] font-semibold text-primary-foreground"
      aria-label={`${count} unread`}
    >
      {label}
    </span>
  );
}

/** Dot on the closed phone-menu button, so unread messages aren't hidden. */
async function UnreadDot() {
  const count = await getUnread();
  if (count <= 0) return null;
  return (
    <span className="absolute top-1.5 right-1.5 size-2.5 rounded-full bg-primary ring-2 ring-background">
      <span className="sr-only">{count} unread messages</span>
    </span>
  );
}

async function HeaderAuth({ layout }: { layout: "desktop" | "mobile" }) {
  await connection();
  const user = await getSessionUser();
  const mobile = layout === "mobile";

  if (user) {
    const profile = await getCurrentProfile();
    const displayLabel =
      profile?.display_name?.trim() || user.email || "Profile";

    if (mobile) {
      return (
        <div className="flex items-center justify-between gap-3 border-t px-3 pt-3">
          <Link
            href="/profile"
            className="inline-flex min-h-11 min-w-0 items-center gap-2 truncate text-sm font-medium"
          >
            <User className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="truncate">{displayLabel}</span>
          </Link>
          <SignOutButton />
        </div>
      );
    }

    return (
      <div className="flex items-center gap-2 pl-1">
        <Link
          href="/profile"
          title="Edit profile"
          aria-label={`Edit profile (${displayLabel})`}
          className="inline-flex h-8 max-w-44 items-center gap-2 truncate border border-foreground/10 bg-foreground/[0.03] pr-3 pl-1 text-xs font-medium text-foreground transition-colors hover:border-foreground/20 hover:bg-foreground/[0.06]"
        >
          <span className="flex size-6 shrink-0 items-center justify-center bg-primary text-[11px] font-semibold text-primary-foreground uppercase">
            {displayLabel.charAt(0)}
          </span>
          <span className="truncate">{displayLabel}</span>
        </Link>
        <SignOutButton />
      </div>
    );
  }

  return (
    <div className={cn("flex items-center gap-1.5", mobile && "border-t px-3 pt-3")}>
      <Button asChild variant={mobile ? "outline" : "ghost"} size={mobile ? "lg" : "sm"} className={cn(mobile && "h-11 flex-1")}>
        <Link href="/login">Sign in</Link>
      </Button>
      <Button asChild size={mobile ? "lg" : "sm"} className={cn(mobile && "h-11 flex-1")}>
        <Link href="/signup">Get started</Link>
      </Button>
    </div>
  );
}

function HeaderAuthFallback() {
  return (
    <div className="flex items-center gap-2">
      <Button asChild variant="ghost" size="sm">
        <Link href="/login">Sign in</Link>
      </Button>
    </div>
  );
}

function NavLink({ href, label, className }: { href: string; label: string; className: string }) {
  return (
    <Link href={href} className={className}>
      {label}
      {href === "/inbox" && (
        <Suspense fallback={null}>
          <InboxUnreadBadge />
        </Suspense>
      )}
    </Link>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("group inline-flex items-center gap-2.5", className)}>
      <span className="flex size-7 items-center justify-center bg-primary text-primary-foreground">
        <RefreshCcw
          className="size-4 transition-transform duration-700 ease-out group-hover:-rotate-180"
          strokeWidth={2.5}
          aria-hidden="true"
        />
      </span>
      <span className="font-heading text-[17px] font-semibold tracking-tight text-foreground">PartCycle</span>
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-foreground/[0.06] bg-background/80 backdrop-blur-xl supports-[backdrop-filter]:bg-background/65">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Logo />

        <nav aria-label="Main" className="hidden items-center gap-0.5 text-sm lg:flex">
          {navLinks.map((link) => (
            <NavLink key={link.href} {...link} className={desktopLinkClass} />
          ))}
          <span className="mx-3 h-5 w-px bg-foreground/15" aria-hidden="true" />
          <Suspense fallback={<HeaderAuthFallback />}>
            <HeaderAuth layout="desktop" />
          </Suspense>
        </nav>

        <MobileNav
          indicator={
            <Suspense fallback={null}>
              <UnreadDot />
            </Suspense>
          }
        >
          <nav aria-label="Main" className="mx-auto max-w-6xl space-y-1 px-2 py-3">
            {navLinks.map((link) => (
              <NavLink key={link.href} {...link} className={mobileLinkClass} />
            ))}
            <div className="pt-2">
              <Suspense fallback={null}>
                <HeaderAuth layout="mobile" />
              </Suspense>
            </div>
          </nav>
        </MobileNav>
      </div>
    </header>
  );
}
