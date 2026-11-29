// Example searches shown on the landing page and /search. Each is a vehicle the seed data
// (#37, see mustInclude in src/lib/seed/marketplace.ts) guarantees listings for, and the
// demo VINs (#26) cover too.
export const SEARCH_EXAMPLES = [
  { year: "2015", make: "Honda", model: "Civic", part: "headlight" },
  { year: "2011", make: "Ford", model: "F-150", part: "tailgate" },
  { year: "2018", make: "Tesla", model: "Model 3", part: "side mirror" },
] as const;

export function exampleHref(example: (typeof SEARCH_EXAMPLES)[number]): string {
  return `/search?${new URLSearchParams(example)}`;
}

export function exampleLabel(example: (typeof SEARCH_EXAMPLES)[number]): string {
  return `${example.year} ${example.make} ${example.model} ${example.part}`;
}
