import type { Case } from '../expectation/index.js';
import { admitPrices, numbersOf, type Numbers } from '../numbers/index.js';
import type { SavedRun } from '../recording/index.js';
import type { Bring } from './evaluate.js';

/** Prepares what the runs took, or nothing when nobody asked. A wrong price is refused before anything else happens, because a strategy may cost money. */
export function countWith(asked: Bring['numbers'], cases: readonly Case[]): ((runs: readonly SavedRun[]) => Numbers) | undefined {
  if (asked === undefined || asked === false) return undefined;
  const prices = asked === true ? undefined : admitPrices(asked.price);
  const questions = new Set(cases.map(({ question }) => question));
  return (runs) => numbersOf(runs.filter(({ question }) => questions.has(question)), prices);
}
