import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_YEAR, MIN_YEAR, type SearchFormValues } from "@/lib/search/search";

// A plain GET form: the search lives in the URL, so results are shareable and the page
// works without client JS. #28 adds its filters as more params on the same form.
export function SearchForm({ values }: { values: SearchFormValues }) {
  return (
    <form
      action="/search"
      method="get"
      role="search"
      className="grid gap-3 rounded-xl border bg-card p-4 shadow-xs sm:grid-cols-[6rem_1fr_1fr] lg:grid-cols-[6rem_1fr_1fr_1.5fr_auto] lg:items-end"
    >
      <Field label="Year" htmlFor="search-year">
        <Input
          id="search-year"
          name="year"
          type="number"
          inputMode="numeric"
          min={MIN_YEAR}
          max={MAX_YEAR}
          placeholder="2015"
          defaultValue={values.year}
          required
        />
      </Field>
      <Field label="Make" htmlFor="search-make">
        <Input id="search-make" name="make" placeholder="Honda" defaultValue={values.make} autoComplete="off" required />
      </Field>
      <Field label="Model" htmlFor="search-model">
        <Input id="search-model" name="model" placeholder="Civic" defaultValue={values.model} autoComplete="off" required />
      </Field>
      <Field label="Part" htmlFor="search-part" className="sm:col-span-3 lg:col-span-1">
        <Input
          id="search-part"
          name="part"
          placeholder="Headlight, alternator, side mirror…"
          defaultValue={values.part}
          autoComplete="off"
          required
        />
      </Field>
      <Button type="submit" className="sm:col-span-3 lg:col-span-1">
        <Search aria-hidden="true" />
        Search
      </Button>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-medium text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}
