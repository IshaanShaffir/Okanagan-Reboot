import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ListingNotFound() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 animate-fade-up flex-col items-center justify-center gap-4 px-4 py-24 text-center">
      <h1 className="font-heading tracking-tight text-2xl font-semibold">Listing not found</h1>
      <p className="text-muted-foreground">
        It may have been taken down by the seller, or the link is wrong.
      </p>
      <Button asChild>
        <Link href="/search">Search for parts</Link>
      </Button>
    </div>
  );
}
