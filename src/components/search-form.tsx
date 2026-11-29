import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_YEAR, MIN_YEAR, type SearchFormValues } from "@/lib/search/search";
import { cn } from "@/lib/utils";

export interface SearchFormProps {
    values?: SearchFormValues;
    cities?: string[];
    selectedCity?: string;
    className?: string;
    showFilters?: boolean;
    /** "hero": the landing page's taller two-row layout (vehicle, then part + city + button). */
    variant?: "default" | "hero";
}

const EMPTY: SearchFormValues = {
    year: "",
    make: "",
    model: "",
    part: "",
    city: "",
    radius: "",
    condition: "",
    minPrice: "",
    maxPrice: "",
};

// A plain GET form shared by the landing page and /search.
// Search criteria and filters live in the URL.
export function SearchForm({
    values = EMPTY,
    cities,
    selectedCity = "",
    className,
    showFilters = false,
    variant = "default",
}: SearchFormProps) {
    const showCity = cities !== undefined && cities.length > 0;
    const hero = variant === "hero" && !showFilters;
    const control = hero ? "h-11 dark:bg-background/50" : undefined;
    const heroSpan = (span: string) => (hero ? span : undefined);

    return (
        <form
            action="/search"
            method="get"
            role="search"
            className={cn(
                "grid gap-3 rounded-2xl border border-foreground/[0.07] bg-card p-4 sm:p-5 lg:items-end",
                hero
                    ? "sm:grid-cols-12 sm:items-end"
                    : showFilters
                    ? "sm:grid-cols-2 lg:grid-cols-5"
                    : "sm:grid-cols-[6rem_1fr_1fr]",
                !showFilters && !hero &&
                    (showCity
                        ? "lg:grid-cols-[6rem_1fr_1fr_1.4fr_10rem_auto]"
                        : "lg:grid-cols-[6rem_1fr_1fr_1.5fr_auto]"),
                className,
            )}
        >
            <Field label="Year" optional htmlFor="search-year" className={heroSpan("sm:col-span-3")}>
                <Input
                    className={control}
                    id="search-year"
                    name="year"
                    type="number"
                    inputMode="numeric"
                    min={MIN_YEAR}
                    max={MAX_YEAR}
                    placeholder="Any"
                    defaultValue={values.year}
                />
            </Field>

            <Field label="Make" htmlFor="search-make" className={heroSpan("sm:col-span-4")}>
                <Input
                    className={control}
                    id="search-make"
                    name="make"
                    placeholder="Honda"
                    defaultValue={values.make}
                    autoComplete="off"
                    required
                />
            </Field>

            <Field label="Model" htmlFor="search-model" className={heroSpan("sm:col-span-5")}>
                <Input
                    className={control}
                    id="search-model"
                    name="model"
                    placeholder="Civic"
                    defaultValue={values.model}
                    autoComplete="off"
                    required
                />
            </Field>

            <Field
                label="Part"
                optional
                htmlFor="search-part"
                className={
                    hero
                        ? showCity ? "sm:col-span-5" : "sm:col-span-9"
                        : showFilters
                        ? "lg:col-span-2"
                        : cn(
                            showCity ? "sm:col-span-2" : "sm:col-span-3",
                            "lg:col-span-1",
                        )
                }
            >
                <Input
                    className={control}
                    id="search-part"
                    name="part"
                    placeholder="Blank = browse all parts"
                    defaultValue={values.part}
                    autoComplete="off"
                />
            </Field>

            {showCity && (
                <Field label="Near" htmlFor="search-city" className={heroSpan("sm:col-span-4")}>
                    <select
                        id="search-city"
                        name="city"
                        defaultValue={selectedCity}
                        className={cn(
                            "w-full min-w-0 cursor-pointer rounded-lg border border-input bg-transparent px-2.5 text-base outline-none transition-[color,border-color,box-shadow] duration-200 hover:border-foreground/20 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30",
                            hero ? "h-11 dark:bg-background/50" : "h-9",
                        )}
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

            {showFilters && (
                <>
                    <Field label="Radius" htmlFor="search-radius">
                        <select
                            id="search-radius"
                            name="radius"
                            defaultValue={values.radius}
                            className={cn("w-full min-w-0 cursor-pointer rounded-lg border border-input bg-transparent px-2.5 text-base outline-none transition-[color,border-color,box-shadow] duration-200 hover:border-foreground/20 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30", "h-9")}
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
                            className={cn("w-full min-w-0 cursor-pointer rounded-lg border border-input bg-transparent px-2.5 text-base outline-none transition-[color,border-color,box-shadow] duration-200 hover:border-foreground/20 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30", "h-9")}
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
                </>
            )}

            <Button
                type="submit"
                size={hero ? "lg" : "default"}
                className={
                    hero
                        ? "h-11 px-5 sm:col-span-3"
                        : showFilters
                        ? "sm:col-span-2 lg:col-span-5"
                        : "sm:col-span-3 lg:col-span-1"
                }
            >
                <Search aria-hidden="true" />
                Search
            </Button>
        </form>
    );
}

function Field({
    label,
    optional = false,
    htmlFor,
    className,
    children,
}: {
    label: string;
    optional?: boolean;
    htmlFor: string;
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <div className={className}>
            <label
                htmlFor={htmlFor}
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
            >
                {label}
                {optional && <span className="ml-1 text-muted-foreground/60">(optional)</span>}
            </label>
            {children}
        </div>
    );
}