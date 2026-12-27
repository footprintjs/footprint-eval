/** What a value holds under a key, and nothing that every object has by birth, such as `constructor`. */
export const held = (bag: Readonly<Record<string, unknown>>, key: string): unknown => (Object.hasOwn(bag, key) ? bag[key] : undefined);

/** Is this something with keys? */
export const isBag = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null;

/** How many names all objects in a value have together. Without recursion, because a file can be nested as deep as it likes. */
function namesIn(value: unknown): number {
  let names = 0;
  for (const open = [value]; open.length > 0; ) {
    const one = open.pop();
    if (!isBag(one)) continue;
    if (!Array.isArray(one)) names += Object.keys(one).length;
    for (const key of Object.keys(one)) open.push(one[key]);
  }
  return names;
}

/** JSON.parse rounds long numbers and keeps only the last of two equal names. */
function losesNothing(text: string, parsed: unknown): boolean {
  let names = 0;
  for (const [, colon, number] of text.matchAll(/"[^"\\]*(?:\\.[^"\\]*)*"(\s*:)?|(-?\d[\d.eE+-]*)/g)) {
    if (colon !== undefined) names++;
    if (number !== undefined && number.replace(/\D/g, '').length > 15 && String(Number(number)) !== number) return false;
  }
  return names === namesIn(parsed);
}

/** Many tools return their data as one text. When that text is JSON, this gives the data. A text that would lose something stays a text. */
export function opened(value: unknown): unknown {
  if (typeof value !== 'string' || !/^\s*[[{]/.test(value)) return value;
  try {
    const data = JSON.parse(value) as unknown;
    return losesNothing(value, data) ? data : value;
  } catch {
    return value;
  }
}
