import type { OwnNumber, OwnNumberChange } from '../ownNumbers/index.js';
import { countOf } from './lines.js';
import { digitsApart, digitsOf } from './numbers.js';

const amount = (value: number, unit?: string, digits = 3): string => `${digitsOf(value, digits)}${unit === undefined ? '' : ` ${unit}`}`;

/** What is usual in one version, how far it goes, and on how many runs that rests. */
export function ownNumberText({ unit, usual, least, most, runs, notKnown }: OwnNumber): string {
  const open = notKnown === 0 ? '' : `not known in ${countOf(notKnown, 'run')}`;
  if (usual === undefined) return `Its number is ${open === '' ? 'not known, because there is no run' : open}`;
  const digits = digitsApart(least!, most!);
  const shown = least === most ? `Always ${amount(usual, unit)}` : `${amount(usual, unit, digits)} on average, from ${digitsOf(least!, digits)} to ${digitsOf(most!, digits)}`;
  return `${shown}, in ${countOf(runs, 'run')}${open === '' ? '' : `, and ${open}`}`;
}

/** What to call the change. `better` and `worse` only when the strategy says which way is better. */
const wordOf = ({ change, better }: OwnNumberChange): string => (better === undefined ? (change === 'more' ? 'higher' : 'lower') : change === better ? 'better' : 'worse');

/** One line for every number of your own: what it was, what it is now, and whether luck could have done that. */
export const ownShiftLines = (changes: readonly OwnNumberChange[] = []): readonly string[] =>
  changes.map((one) => {
    const { name, unit, change, before, after, mayBeChance, leftOut, questions } = one;
    if (before === undefined || after === undefined) return `${name}: the numbers cannot be compared, because no question has one in both versions`;
    const without = leftOut === undefined ? '' : `, without ${countOf(leftOut, 'question')} of which a version has no number`;
    const both = `${amount(before, unit, digitsApart(before, after))} before and ${amount(after, unit, digitsApart(before, after))} now${without}`;
    if (change === 'same') return `${name}: the same number, ${both}`;
    // One run far away from all others can turn the averages round.
    const agrees = change === 'more' ? after > before : after < before;
    const word = `${wordOf(one)}${agrees ? '' : ` in ${String(questions!.thisWay)} of ${countOf(questions!.of, 'question')}`}`;
    return mayBeChance ? `${name}: ${word}, but that may be chance, ${both}` : `${name}: clearly ${word}, ${both}`;
  });
