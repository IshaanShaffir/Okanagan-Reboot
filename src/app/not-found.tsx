import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 animate-fade-up flex-col items-center justify-center gap-4 px-4 py-24 text-center">
      <SearchX className="size-10 text-muted-foreground" aria-hidden="true" />
      <h1 className="font-heading tracking-tight text-2xl font-semibold">Page not found</h1>
      <p className="text-muted-foreground">
        That link doesn&apos;t go anywhere. It may have moved, or there might be a typo.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link href="/search">Find parts</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/">Go home</Link>
        </Button>
      </div>
    </div>
  );
}
