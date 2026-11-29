import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_YEAR, MIN_YEAR, type SearchFormValues } from "@/lib/search/search";
import { cn } from "@/lib/utils";

export interface SearchFormProps {
  values?: SearchFormValues;
  // City names for the "Near" dropdown; omit to hide it.
  cities?: string[];
  // The city to preselect: "" is "Anywhere".
  selectedCity?: string;
  className?: string;
}

const EMPTY: SearchFormValues = { year: "", make: "", model: "", part: "" };

// A plain GET form shared by the landing page and /search: the search lives in the URL,
// so results are shareable and it works without client JS. #28 adds its filters as more
// params on the same form.
export function SearchForm({ values = EMPTY, cities, selectedCity = "", className }: SearchFormProps) {
  const showCity = cities !== undefined && cities.length > 0;

  return (
    <form
      action="/search"
      method="get"
      role="search"
      className={cn(
        "grid gap-3 rounded-xl border bg-card p-4 shadow-xs sm:grid-cols-[6rem_1fr_1fr] lg:items-end",
        showCity
          ? "lg:grid-cols-[6rem_1fr_1fr_1.4fr_10rem_auto]"
          : "lg:grid-cols-[6rem_1fr_1fr_1.5fr_auto]",
        className,
      )}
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
      <Field
        label="Part"
        htmlFor="search-part"
        className={cn(showCity ? "sm:col-span-2" : "sm:col-span-3", "lg:col-span-1")}
      >
        <Input
          id="search-part"
          name="part"
          placeholder="Headlight, alternator, side mirror…"
          defaultValue={values.part}
          autoComplete="off"
          required
        />
      </Field>
      {showCity && (
        <Field label="Near" htmlFor="search-city">
          {/* Native select so the form keeps working without JS (the shadcn Select is client-only). */}
          <select
            id="search-city"
            name="city"
            defaultValue={selectedCity}
            className="h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2 text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30"
          >
            <option value="">Anywhere</option>
            {cities.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
        </Field>
      )}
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
