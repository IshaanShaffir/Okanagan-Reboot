import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_YEAR, MIN_YEAR, type SearchFormValues } from "@/lib/search/search";

export interface SearchCity {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

interface SearchFormProps {
  values: SearchFormValues;
  cities: SearchCity[];
}

// A plain GET form: search criteria and filters live in the URL,
// so results are shareable and work without client JavaScript.
export function SearchForm({ values, cities }: SearchFormProps) {
  return (
    <form
      action="/search"
      method="get"
      role="search"
      className="grid gap-3 rounded-xl border bg-card p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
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
      <Field label="Part" htmlFor="search-part" className="lg:col-span-2">
        <Input
          id="search-part"
          name="part"
          placeholder="Headlight, alternator, side mirror…"
          defaultValue={values.part}
          autoComplete="off"
          required
        />
      </Field>
      <Field label="City" htmlFor="search-city">
        <select
          id="search-city"
          name="city"
          defaultValue={values.city}
          className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="">Select a city</option>
          {cities.map((city) => (
            <option key={city.id} value={city.id}>
              {city.name}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Radius" htmlFor="search-radius">
        <select
          id="search-radius"
          name="radius"
          defaultValue={values.radius}
          className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="">Any distance</option>
          <option value="25">25 km</option>
          <option value="50">50 km</option>
          <option value="100">100 km</option>
        </select>
      </Field>
      <Field label="Condition" htmlFor="search-condition">
        <select
          id="search-condition"
          name="condition"
          defaultValue={values.condition}
          className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="">Any condition</option>
          <option value="new">New</option>
          <option value="used_good">Used - Good</option>
          <option value="used_fair">Used - Fair</option>
          <option value="for_parts">For parts</option>
        </select>
      </Field>

      <Field label="Min. price ($)" htmlFor="search-min-price">
        <Input
          id="search-min-price"
          name="minPrice"
          type="number"
          min={0}
          max={21474836.47}
          step="0.01"
          placeholder="0"
          defaultValue={values.minPrice}
        />
      </Field>

      <Field label="Max. price ($)" htmlFor="search-max-price">
        <Input
          id="search-max-price"
          name="maxPrice"
          type="number"
          min={0}
          max={21474836.47}
          step="0.01"
          placeholder="Any"
          defaultValue={values.maxPrice}
        />
      </Field>
      <Button type="submit" className="sm:col-span-2 lg:col-span-5">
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
