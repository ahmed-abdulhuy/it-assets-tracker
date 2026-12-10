type Field = string | number | null | undefined

/**
 * Case-insensitive multi-term match: every whitespace-separated term in
 * `query` must appear in at least one of `fields`. Empty query matches all.
 */
export function matches(query: string, ...fields: Field[]): boolean {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (!terms.length) return true
  const haystack = fields
    .filter((f): f is string | number => f !== null && f !== undefined)
    .map(f => String(f).toLowerCase())
  return terms.every(t => haystack.some(h => h.includes(t)))
}
