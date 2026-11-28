import Link from "next/link";
import { Button } from "@/components/ui/button";

// Simple home page; the real landing page is #23.
export default function Home() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-20">
      <h1 className="max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">
        Used auto parts, <span className="text-primary">a second life.</span>
      </h1>
      <p className="mt-4 max-w-xl text-lg text-muted-foreground">
        Find the part you need from salvage yards, mechanics and neighbours
        across Kelowna and the Okanagan — or part out a vehicle in minutes.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild size="lg">
          <Link href="/search">Find parts</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/sell">Sell a vehicle</Link>
        </Button>
      </div>
    </div>
  );
}
