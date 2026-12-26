const same = (one: unknown, other: unknown): boolean => JSON.stringify(one) === JSON.stringify(other);
const isBag = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

export interface FieldDifference {
  /** For example `result.rows[0].site`. Empty when the whole value differs. */
  readonly path: string;
  /** What the field lies in: `result.rows[0]`. */
  readonly parent: string;
  readonly before: unknown;
  readonly after: unknown;
}

/** Many tools return their data as one text. When that text is JSON, its fields are compared, not the text. */
function opened(value: unknown): unknown {
  if (typeof value !== 'string' || !/^\s*[[{]/.test(value)) return value;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return value;
  }
}

/** A key with a dot or a bracket in it is quoted, so that a path can be read in one way only. */
const nameIn = (at: string, key: string): string => (/[.[\]"]/.test(key) ? `${at}[${JSON.stringify(key)}]` : at === '' ? key : `${at}.${key}`);

/** Every field in which two values differ. */
export function fields(before: unknown, after: unknown, at = '', parent = ''): readonly FieldDifference[] {
  if (same(before, after)) return [];
  const whole = [{ path: at, parent, before, after }];
  const [one, other] = [opened(before), opened(after)];
  if (!isBag(one) || !isBag(other) || Array.isArray(one) !== Array.isArray(other)) return whole;
  const nameOf = (key: string): string => (Array.isArray(one) ? `${at}[${key}]` : nameIn(at, key));
  const inside = [...new Set([...Object.keys(one), ...Object.keys(other)])].flatMap((key) => fields(one[key], other[key], nameOf(key), at));
  // Two texts with the same fields still differ, for example in a number too long for JSON.parse.
  return inside.length > 0 ? inside : whole;
}

/** A path and everything it lies in: `a.b[0]`, `a.b`, `a` and the whole. */
export const upTo = (path: string): readonly string[] => ['', ...[...path.matchAll(/[.[]/g)].map(({ index }) => path.slice(0, index)), path];

/** A field without its place in a list: `rows[3].text` is `rows[].text`. */
export const shape = (path: string): string => path.replace(/\[\d+\]/g, '[]');
