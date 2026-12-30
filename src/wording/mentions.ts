import { edgeAfter, edgeBefore } from './edges.js';
import { plain, spelled, type Way } from './plain.js';

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The ways to read an answer that can matter for this phrase. */
function waysFor(phrase: string): readonly Way[] {
  const ways: readonly Way[] = /\p{Nd}/u.test(phrase) ? [{}, { oneNumber: true }] : [{}];
  return /[*_]/.test(phrase) ? [...ways, ...ways.map((way) => ({ ...way, keepsMarks: true }))] : ways;
}

/**
 * Does `text` contain `phrase` as a whole? `41250` is not in `412500`, `5` is not in `1.5` or `-5`,
 * `North` is not in `Northern`, and `S` is not in `it's`. It reads words, not meaning: "not at 41250" does contain `41250`.
 * Where the text can be read in two ways, one of them is enough.
 */
export function mentions(text: string, phrase: string): boolean {
  const [said, wanted] = [spelled(text), spelled(phrase)];
  return waysFor(phrase).some((way) => contains(said(way), wanted(way)));
}

const contains = (text: string, wanted: string): boolean => wanted !== '' && new RegExp(edgeBefore(wanted) + escaped(wanted) + edgeAfter(wanted), 'v').test(text);

/** The same answer in other clothes: used to notice an agent that always says one thing. */
export const sameWords = (one: string, other: string): boolean => plain(one) === plain(other);
