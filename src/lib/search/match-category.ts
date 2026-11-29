// Map a buyer's free-text part query ("headlamp", "front brakes") onto one of the #12
// part categories, using the synonyms stored in `part_categories`.

export interface CategoryOption {
  id: string;
  name: string;
  synonyms: string[];
}

export interface CategoryMatch {
  // Usually one; a broad query like "brakes" covers every category it partly matches
  // (Brake Caliper, Brake Pads, Brake Rotor).
  categories: CategoryOption[];
  // The name or synonym that matched, for the "Showing results for …" hint.
  matchedTerm: string;
}

// Past this many, the query is too vague to be useful ("light" alone isn't).
const MAX_PARTIAL_MATCHES = 4;

export function normalizeTerm(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map(singularize)
    .join(" ");
}

// Just enough to make "headlights" match "Headlight" and "brake pads" match "Brake Pads"
// (both sides go through it, so it only has to be consistent, not grammatical).
function singularize(word: string): string {
  if (word.length <= 3 || word.endsWith("ss")) return word;
  if (word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (/(ch|sh|x)es$/.test(word)) return word.slice(0, -2);
  if (word.endsWith("s")) return word.slice(0, -1);
  return word;
}

function containsPhrase(haystack: string, needle: string): boolean {
  return ` ${haystack} `.includes(` ${needle} `);
}

export function matchCategory(
  query: string,
  categories: CategoryOption[],
): CategoryMatch | null {
  const q = normalizeTerm(query);
  if (!q) return null;

  const terms = categories.flatMap((category) =>
    [category.name, ...category.synonyms].map((term) => ({
      category,
      term,
      normalized: normalizeTerm(term),
    })),
  );

  // 1. Exact name or synonym: "headlamp" → Headlight.
  const exact = terms.find((t) => t.normalized === q);
  if (exact) return { categories: [exact.category], matchedTerm: exact.term };

  // 2. The query contains a whole term: "driver side headlight" → Headlight. Prefer the
  //    longest term so "brake pad" beats a shorter overlap.
  const contained = terms
    .filter((t) => t.normalized && containsPhrase(q, t.normalized))
    .sort((a, b) => b.normalized.length - a.normalized.length)[0];
  if (contained) return { categories: [contained.category], matchedTerm: contained.term };

  // 3. Terms that contain the query: "caliper" → Brake Caliper, "brakes" → all three
  //    brake categories. Ignore very short queries, or "a" would match everything.
  if (q.length >= 3) {
    const partial = terms.filter((t) => containsPhrase(t.normalized, q));
    const categories = [...new Map(partial.map((t) => [t.category.id, t.category])).values()];
    if (categories.length > 0 && categories.length <= MAX_PARTIAL_MATCHES) {
      return { categories, matchedTerm: query.trim() };
    }
  }

  return null;
}
