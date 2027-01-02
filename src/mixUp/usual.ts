/** What more than half of these say. */
export function majorityOf(values: readonly string[]): string | undefined {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].find(([, count]) => count * 2 > values.length)?.[0];
}

/**
 * What is usual among these. Nothing when they do not agree, as when a text has the time of day in it.
 * Of two that are said equally often, the first. That is no proof of which is right, but both are named. Of only two files nobody can say that much.
 */
export const usualOf = (values: readonly string[]): string | undefined => majorityOf(values) ?? (values.length > 2 && new Set(values).size === 2 ? values[0] : undefined);
