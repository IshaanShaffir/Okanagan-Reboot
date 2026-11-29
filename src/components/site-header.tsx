import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { User } from "lucide-react";
import { getCurrentProfile, getSessionUser } from "@/lib/auth/session";
import { Button } from "@/components/ui/button";
import { SignOutButton } from "@/components/sign-out-button";

const navLinks = [
  { href: "/search", label: "Find parts" },
  { href: "/sell", label: "Sell a vehicle" },
  { href: "/dashboard", label: "Your garage" },
  { href: "/valuation", label: "Valuation" },
  { href: "/inbox", label: "Inbox" },
];

async function HeaderAuth() {
  await connection();
  const user = await getSessionUser();

  if (user) {
    const profile = await getCurrentProfile();
    const displayLabel =
      profile?.display_name?.trim() || user.email || "Profile";

    return (
      <div className="flex items-center gap-2 pl-1">
        <Link
          href="/profile"
          title="Edit profile"
          aria-label={`Edit profile (${displayLabel})`}
          className="inline-flex max-w-44 items-center gap-1.5 truncate rounded-md bg-muted px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted/80"
        >
          <User className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span className="hidden truncate sm:inline">{displayLabel}</span>
        </Link>
        <SignOutButton />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
        <Link href="/signup">Sign up</Link>
      </Button>
      <Button asChild size="sm">
        <Link href="/login">Sign in</Link>
      </Button>
    </div>
  );
}

function HeaderAuthFallback() {
  return (
    <div className="flex items-center gap-2">
      <Button asChild size="sm">
        <Link href="/login">Sign in</Link>
      </Button>
    </div>
  );
}

export function SiteHeader() {
  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Link
          href="/"
          className="font-heading text-xl font-bold tracking-tight text-primary"
        >
          PartCycle
        </Link>

        <nav className="flex items-center gap-1 overflow-x-auto text-sm sm:gap-4">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="whitespace-nowrap rounded-md px-2 py-1 text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}

          <Suspense fallback={<HeaderAuthFallback />}>
            <HeaderAuth />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
