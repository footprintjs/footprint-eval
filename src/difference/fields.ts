const same = (one: unknown, other: unknown): boolean => JSON.stringify(one) === JSON.stringify(other);
const isBag = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

export interface FieldDifference {
  /** For example `result.rows[0].site`. Empty when the whole value differs. */
  readonly path: string;
  readonly before: unknown;
  readonly after: unknown;
}

/** Every field in which two values differ. */
export function fields(before: unknown, after: unknown, at = ''): readonly FieldDifference[] {
  if (same(before, after)) return [];
  if (!isBag(before) || !isBag(after) || Array.isArray(before) !== Array.isArray(after)) return [{ path: at, before, after }];
  const step = (key: string): string => (Array.isArray(before) ? `[${key}]` : at === '' ? key : `.${key}`);
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].flatMap((key) => fields(before[key], after[key], at + step(key)));
}

/** Is `path` the field `root`, or something inside it? */
export const isWithin = (path: string, root: string): boolean => path === root || (path.startsWith(root) && (root === '' || /^[.[]/.test(path.slice(root.length))));

/** A field without its place in a list: `rows[3].text` is `rows[].text`. */
export const shape = (path: string): string => path.replace(/\[\d+\]/g, '[]');
