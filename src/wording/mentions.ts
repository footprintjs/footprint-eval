import { plain } from './plain.js';

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Scripts that write words without a space between them, so a neighbour says nothing about where a word ends. */
const unspaced = ['Han', 'Hiragana', 'Katakana', 'Hangul', 'Thai', 'Lao', 'Khmer', 'Myanmar'].map((script) => String.raw`\p{scx=${script}}`).join('');
/** A letter, digit or accent that belongs to the word next to it. */
const joins = String.raw`[[\p{L}\p{N}\p{M}]--[${unspaced}]]`;

/**
 * Does `text` contain `phrase` as a whole? `41250` is not in `412500`, `5` is not in `1.5` or `-5`,
 * and `North` is not in `Northern`. It reads words, not meaning: "not at 41250" does contain `41250`.
 */
export function mentions(text: string, phrase: string): boolean {
  const wanted = plain(phrase);
  if (wanted === '') return false;
  const is = (pattern: string): boolean => new RegExp(pattern, 'v').test(wanted);
  const before = is(String.raw`^\d`) ? String.raw`(?<!${joins}|\d[.,]|(?<!${joins})-)` : is(String.raw`^(?:${joins}|[\-.]\d)`) ? `(?<!${joins})` : '';
  const after = is(String.raw`\d$`) ? String.raw`(?!${joins}|[.,]\d)` : is(`${joins}$`) ? `(?!${joins})` : '';
  return new RegExp(before + escaped(wanted) + after, 'v').test(plain(text));
}

/** The same answer in other clothes: used to notice an agent that always says one thing. */
export const sameWords = (one: string, other: string): boolean => plain(one) === plain(other);
