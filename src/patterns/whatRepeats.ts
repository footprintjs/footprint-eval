/** The same thing, seen in several places. */
export interface Pattern {
  readonly what: string;
  /** Where it was seen, in the order given. */
  readonly seenIn: readonly string[];
}

/** Groups sightings of the same thing, the most frequent first. It counts and does not explain. */
export function whatRepeats(sightings: readonly { readonly what: string; readonly where: string }[]): readonly Pattern[] {
  const seen = new Map<string, string[]>();
  for (const { what, where } of sightings) {
    const places = seen.get(what) ?? [];
    if (!places.includes(where)) places.push(where);
    seen.set(what, places);
  }
  return [...seen]
    .map(([what, seenIn]) => ({ what, seenIn }))
    .sort((a, b) => b.seenIn.length - a.seenIn.length || (a.what < b.what ? -1 : 1));
}
