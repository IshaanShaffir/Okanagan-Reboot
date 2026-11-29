import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { User } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { SignOutButton } from "@/components/sign-out-button";

const navLinks = [
  { href: "/search", label: "Find parts" },
  { href: "/sell", label: "Sell a vehicle" },
  { href: "/valuation", label: "Valuation" },
  { href: "/inbox", label: "Inbox" },
];

async function HeaderAuth() {
  // Checking the session reads Date.now() (token expiry), which Cache Components
  // refuses to prerender — so say outright that this is request-time work. Only
  // bites when a session cookie exists, which is why it's invisible logged out.
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    return (
      <div className="flex items-center gap-2 pl-1">
        <span
          title={user.email ?? "Signed in"}
          className="hidden max-w-40 items-center gap-1.5 truncate rounded-md bg-muted px-2.5 py-1 text-xs font-medium text-foreground md:inline-flex"
        >
          <User className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span className="truncate">{user.email}</span>
        </span>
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
