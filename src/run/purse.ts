import { numbersOf, type Prices } from '../numbers/index.js';
import { readRecording, recordingsIn } from '../recording/index.js';

/** What the runs in the folder have cost so far. */
export interface Purse {
  /** Counts a run that was made. It gives back why its cost is not known, if it is not. A run that failed counts at least as much as the dearest one before it, because nobody knows what its last call cost. */
  readonly count: (file: unknown) => string | undefined;
  /** Would another run that costs as much as the dearest one so far still fit below the limit? */
  readonly hasRoom: () => boolean;
  readonly sum: () => Sum;
}

/** What is known of the cost, and what is not. */
export interface Sum {
  /** What counts against the limit: each run whose cost is not known, like the dearest one before it. */
  readonly spent: number;
  readonly dearest: number;
  /** What the runs cost of which that is known. */
  readonly known: number;
  /** How many runs have a cost that nobody knows, and why the first of them has. */
  readonly unknown: number;
  readonly why?: string;
}

/** Keeps the sum of everything that was spent, also for the questions that come first in a conversation. */
export function purseFor(prices: Prices, limit = Infinity): Purse {
  let sum: Sum = { spent: 0, dearest: 0, known: 0, unknown: 0 };
  return {
    count: (file) => {
      const read = recordingsIn(file).map(readRecording);
      const runs = read.flatMap((one) => (typeof one === 'string' ? [] : [one]));
      const { dollars, notKnown } = numbersOf(runs, prices, read.length - runs.length);
      const cost = dollars?.together ?? 0;
      const isKnown = dollars?.isAll === true;
      const hasFailed = runs.some(({ failed }) => failed);
      const counted = isKnown ? cost : Math.max(cost, sum.dearest);
      const why = isKnown ? undefined : notKnown.map(({ what }) => what).join('; ') || 'the run failed';
      const first = sum.why ?? why;
      sum = { spent: sum.spent + counted, dearest: Math.max(sum.dearest, counted), known: sum.known + (isKnown ? cost : 0), unknown: sum.unknown + (isKnown ? 0 : 1), ...(first !== undefined && { why: first }) };
      return isKnown || hasFailed ? undefined : why;
    },
    hasRoom: () => sum.spent + sum.dearest <= limit,
    sum: () => sum,
  };
}
