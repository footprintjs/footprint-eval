import { keyIn } from './names.js';
import { held, isBag, opened } from './opened.js';

/** Fields that lie deeper are compared as a whole. A file can be nested as deep as it likes, and must not break the comparison. */
const deepest = 100;

export interface FieldDifference {
  /** For example `result.rows[0].site`. Empty when the whole value differs. */
  readonly path: string;
  /** What the field lies in: `result.rows[0]`. */
  readonly parent: string;
  readonly before: unknown;
  readonly after: unknown;
}

const alike = (one: object, other: object): boolean => Array.isArray(one) === Array.isArray(other);
const keysOf = (one: object, other: object): readonly string[] => [...new Set([...Object.keys(one), ...Object.keys(other)])];

/** Are two values the same all the way down? Without recursion. */
function same(before: unknown, after: unknown): boolean {
  for (const open: [unknown, unknown][] = [[before, after]]; open.length > 0; ) {
    const [one, other] = open.pop()!;
    if (one === other) continue;
    if (!isBag(one) || !isBag(other) || !alike(one, other)) return false;
    for (const key of keysOf(one, other)) open.push([held(one, key), held(other, key)]);
  }
  return true;
}

/** Every field in which two values differ. */
export function fields(before: unknown, after: unknown, at = '', parent = '', depth = 0): readonly FieldDifference[] {
  if (before === after) return [];
  const whole = [{ path: at, parent, before, after }];
  const [one, other] = [opened(before), opened(after)];
  if (!isBag(one) || !isBag(other) || !alike(one, other)) return whole;
  if (depth === deepest) return same(one, other) ? [] : whole;
  const nameOf = (key: string): string => (Array.isArray(one) ? `${at}[${key}]` : keyIn(at, key));
  const inside = keysOf(one, other).flatMap((key) => fields(held(one, key), held(other, key), nameOf(key), at, depth + 1));
  // Two texts with the same data in them are still two texts.
  const areTexts = typeof before === 'string' || typeof after === 'string';
  return inside.length === 0 && areTexts ? whole : inside;
}

/** A path and everything it lies in: `a.b[0]`, `a.b`, `a` and the whole. */
export const upTo = (path: string): readonly string[] => ['', ...[...path.matchAll(/[.[]/g)].map(({ index }) => path.slice(0, index)), path];

/** A field without its place in a list: `rows[3].text` is `rows[].text`. */
export const shape = (path: string): string => path.replace(/\[\d+\]/g, '[]');
