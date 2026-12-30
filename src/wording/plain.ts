import { laidOut } from './json.js';
import { joins } from './letters.js';

/** The zero of the other digits people write numbers with: Arabic, Persian, Hindi, Bengali, Gurmukhi, Gujarati, Tamil, Telugu, Kannada, Malayalam, Thai, Lao, full-width. */
const zeros = [0x0660, 0x06f0, 0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0be6, 0x0c66, 0x0ce6, 0x0d66, 0x0e50, 0x0ed0, 0xff10];

function digit(char: string): string {
  const code = char.codePointAt(0) ?? 0;
  const zero = zeros.find((first) => code >= first && code <= first + 9);
  return zero === undefined ? char : String(code - zero);
}

/** Some texts can be read in two ways. Without a word about it, the way that is right more often is taken. */
export interface Way {
  /** The stars in `COUNT(*) + COUNT(*)` are part of the words, and do not make them slanted. */
  readonly keepsMarks?: boolean;
  /** `total,41,250` is a word and one number, and not a list. */
  readonly oneNumber?: boolean;
}

/** `**381**,**412**` is a list. Without its marks it would look like 381,412. */
const apart = (text: string): string => text.replace(/(?<=\p{Nd}[*_]{1,3}),(?=[*_]{0,3}\p{Nd})|(?<=\p{Nd}),(?=[*_]{1,3}\p{Nd})/gu, ', ');

/** Takes the stars or lines away that make words bold or slanted. `2 ** 3`, `*.ts` and `read_site` have none, and no slanted words start with a closing bracket or a comma. */
const unmarked = (text: string): string =>
  text
    .replace(/(?<![\p{L}\p{N}*])(\*{1,3})(?=[^\s*),;])([^*\n]*[^\s*])\1(?![\p{L}\p{N}*])/gu, '$2')
    .replace(/(?<![\p{L}\p{N}_])(_{1,3})(?=[^\s_])([^_\n]*[^\s_])\1(?![\p{L}\p{N}_])/gu, '$2');

/** Tells the comma of a list from the one in 41,250. A list without spaces shows itself by a word before the numbers, or by a number too long for a group. */
const separated = (text: string, { oneNumber = false }: Way): string =>
  text
    .replace(/"\s*:\s*/g, '":')
    .replace(/(?<=["\]}\d]),(?=["[{])/g, ', ')
    .replace(/(?<=[^\d\s],)\d{1,3}(?:,\d{3})+/g, (list) => list.replaceAll(',', oneNumber ? '' : ', '))
    .replace(/(?<![\d.,])\d{1,3}(?:[,\u00a0\u2009\u202f]\d{3})+(?!,?\d)/g, (number) => number.replace(/\D/g, ''))
    .replace(/(?<=\d{4}),(?=\d)/g, ', ');

/** The noughts in 110.00, which is 110. Not in 41.000, which can be a thousand times more, and not in 1.0.0 or v2.0. `USB 2.0` does become `USB 2`. */
const noughts = new RegExp(String.raw`(?<!${joins}|\d[.,])(\d+)\.0{1,2}(?!\d|[.,]\d)`, 'gv');

/** One spelling for things that mean the same: case, spaces, accents, quotes, bold, hyphens, digits, minus signs, JSON, the comma in 41,250, the apostrophe in 1'250 and the noughts in 110.00. */
export function spelled(text: string): (way: Way) => string {
  const words = apart(laidOut(text));
  return (way) =>
    separated(
      (way.keepsMarks ? words : unmarked(words))
        // A line break written as \n, in JSON that is cut off or has a mistake in it.
        .replace(/\\[nrt](?![a-z])/g, ' ')
        .normalize('NFC')
        .toLowerCase()
        .replaceAll('’', "'")
        .replace(/[“”]/g, '"')
        .replace(/(?<=\p{Nd})'(?=\p{Nd}{3}(?!\p{Nd}))/gu, '')
        .replace(/[\u2010\u2011]/g, '-')
        .replace(/\p{Nd}/gu, digit)
        .replace(/−|(?<![\p{L}\p{N}])–(?=\d)/gu, '-'),
      way,
    )
      .replace(noughts, '$1')
      .replace(/\s+/g, ' ')
      .trim();
}

/** The text in its first spelling, for a plain comparison. */
export const plain = (text: string): string => spelled(text)({});
