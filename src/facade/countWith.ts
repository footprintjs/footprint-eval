import type { Case } from '../expectation/index.js';
import { admitPrices, numbersOf, type Numbers } from '../numbers/index.js';
import type { Refused, SavedRun } from '../recording/index.js';
import type { Bring } from './evaluate.js';

/** Prepares what the runs took, or nothing when nobody asked. A wrong price is refused before anything else happens, because a strategy may cost money. */
export function countWith(asked: Bring['numbers'], cases: readonly Case[]): ((read: { readonly runs: readonly SavedRun[]; readonly refused: readonly Refused[] }) => Numbers) | undefined {
  if (asked === undefined || asked === false) return undefined;
  if (asked !== true && (typeof asked !== 'object' || asked === null)) throw new TypeError('numbers must be true, or { price } with a price for your models');
  const prices = asked === true ? undefined : admitPrices(asked.price);
  const questions = new Set(cases.map(({ question }) => question));
  // The second copy of a run cost nothing.
  return ({ runs, refused }) => numbersOf(runs.filter(({ question }) => questions.has(question)), prices, refused.filter(({ why }) => why !== 'the same run was given twice').length);
}
