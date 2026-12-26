import { laidOut } from './json.js';

/** The zero of the other digits people write numbers with: Arabic, Persian, Hindi, Bengali, Gurmukhi, Gujarati, Tamil, Telugu, Kannada, Malayalam, Thai, Lao, full-width. */
const zeros = [0x0660, 0x06f0, 0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0be6, 0x0c66, 0x0ce6, 0x0d66, 0x0e50, 0x0ed0, 0xff10];

function digit(char: string): string {
  const code = char.codePointAt(0) ?? 0;
  const zero = zeros.find((first) => code >= first && code <= first + 9);
  return zero === undefined ? char : String(code - zero);
}

/** One spelling for things that mean the same: case, spaces, accents, quotes, bold, hyphens, digits, minus signs, and the comma in 41,250. */
export const plain = (text: string): string =>
  laidOut(text)
    .normalize('NFC')
    .toLowerCase()
    .replaceAll('’', "'")
    .replace(/[“”]/g, '"')
    .replace(/[\u2010\u2011]/g, '-')
    .replace(/(?<![\p{L}\p{N}*])\*\*([^*\n]+)\*\*(?![\p{L}\p{N}*])/gu, '$1')
    .replace(/\p{Nd}/gu, digit)
    .replace(/−|(?<![\p{L}\p{N}])–(?=\d)/gu, '-')
    .replace(/(?<![\d.,])\d{1,3}(?:[,\u00a0\u2009\u202f]\d{3})+(?!,?\d)/g, (number) => number.replace(/\D/g, ''))
    .replace(/(?<=\d{4}),(?=\d{4})/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
