import { joins } from './letters.js';

/** What follows the apostrophe in `it's`, `don't`, `I'm`, `I'd`, `you're`, `we've` and `you'll`. */
const ending = `(?:s|t|m|d|re|ve|ll)(?!${joins})`;

const matches = (text: string, pattern: string): boolean => new RegExp(pattern, 'v').test(text);

/** What may not stand before a phrase, or it would be a piece of a longer word or number: no `5` in `1.5`, no `S` in `it's`. */
export function edgeBefore(phrase: string): string {
  if (matches(phrase, String.raw`^\d`)) return String.raw`(?<!${joins}|\d[.,]|(?<!${joins})-)`;
  if (matches(phrase, `^${ending}`)) return `(?<!${joins}|${joins}')`;
  return matches(phrase, String.raw`^(?:${joins}|[\-.]\d)`) ? `(?<!${joins})` : '';
}

/** The same for what comes after it: no `5` in `5.1`, no `can` in `can't`, no `L` in `L'Oréal`. */
export function edgeAfter(phrase: string): string {
  if (matches(phrase, String.raw`\d$`)) return String.raw`(?!${joins}|[.,]\d)`;
  if (matches(phrase, 'n$')) return `(?!${joins}|'t(?!${joins}))`;
  if (matches(phrase, `(?<!${joins})${joins}$`)) return `(?!${joins}|'(?!${ending})${joins})`;
  return matches(phrase, `${joins}$`) ? `(?!${joins})` : '';
}
