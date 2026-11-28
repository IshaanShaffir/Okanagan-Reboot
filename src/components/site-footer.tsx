export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:justify-between">
        <p>
          <span className="font-heading font-semibold text-foreground">
            PartCycle
          </span>{" "}
          — giving automotive parts a second life.
        </p>
        <p>Kelowna · West Kelowna · Lake Country · Vernon · Penticton · Peachland</p>
      </div>
    </footer>
  );
}
