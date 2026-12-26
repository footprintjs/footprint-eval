/** One spelling for things that mean the same: case, spaces, curly quotes, and the comma in 41,250. */
const plain = (text: string): string =>
  text
    .toLowerCase()
    .replaceAll('’', "'")
    .replace(/(?<=\d),(?=\d{3}(?!\d))/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Does `text` contain `phrase` as a whole? `41250` is not in `412500`, `5` is not in `1.5` or `-5`,
 * and `North` is not in `Northern`. It reads words, not meaning: "not at 41250" does contain `41250`.
 */
export function mentions(text: string, phrase: string): boolean {
  const wanted = plain(phrase);
  if (wanted === '') return false;
  const before = /^\d/.test(wanted) ? String.raw`(?<![\p{L}\p{N}]|\d[.,]|(?<![\p{L}\p{N}])-)` : String.raw`(?<![\p{L}\p{N}])`;
  const after = /\d$/.test(wanted) ? String.raw`(?![\p{L}\p{N}]|[.,]\d)` : String.raw`(?![\p{L}\p{N}])`;
  const starts = /^[\p{L}\p{N}]/u.test(wanted) ? before : '';
  const ends = /[\p{L}\p{N}]$/u.test(wanted) ? after : '';
  return new RegExp(`${starts}${escaped(wanted)}${ends}`, 'u').test(plain(text));
}

/** The same answer in other clothes: used to notice an agent that always says one thing. */
export const sameWords = (one: string, other: string): boolean => plain(one) === plain(other);
