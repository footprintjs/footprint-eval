import { numbersOf, type Prices } from '../numbers/index.js';
import { readRecording, recordingsIn } from '../recording/index.js';

/** What the runs in the folder have cost so far. */
export interface Purse {
  /** Counts a run that was made. It gives back why its cost is not known, unless the run failed: nobody knows what its last call cost. */
  readonly count: (file: unknown) => string | undefined;
  /** Would another run that costs as much as the dearest one so far still fit below the limit? */
  readonly hasRoom: () => boolean;
  readonly sum: () => Sum;
}

/** What is known of the cost, and what is not. The same runs give the same sum, in whatever order they are counted. */
export interface Sum {
  /** What counts against the limit: each run of unknown cost like the dearest one of all. */
  readonly spent: number;
  readonly dearest: number;
  /** What the runs cost of which that is known. */
  readonly known: number;
  /** How many runs have a cost that nobody knows, and every reason for it. */
  readonly unknown: number;
  readonly why?: string;
}

/** Keeps the sum of everything that was spent, also for the questions that come first in a conversation. */
export function purseFor(prices: Prices, limit = Infinity): Purse {
  let [known, unknown, dearest] = [0, 0, 0];
  const reasons = new Set<string>();
  const spent = (): number => known + unknown * dearest;
  return {
    count: (file) => {
      const read = recordingsIn(file).map(readRecording);
      const runs = read.flatMap((one) => (typeof one === 'string' ? [] : [one]));
      const { dollars, notKnown } = numbersOf(runs, prices, read.length - runs.length);
      // Of a run that broke off this is what its finished calls cost.
      const cost = dollars?.together ?? 0;
      dearest = Math.max(dearest, cost);
      if (dollars?.isAll === true) {
        known += cost;
        return undefined;
      }
      unknown++;
      const why = notKnown.length > 0 ? notKnown.map(({ what }) => what) : ['the run failed'];
      for (const one of why) reasons.add(one);
      return runs.some(({ failed }) => failed) ? undefined : why.join('; ');
    },
    // A computer counts 0.1 three times as a hair more than 0.3.
    hasRoom: () => spent() + dearest <= limit * (1 + 1e-9),
    sum: () => ({ spent: spent(), dearest, known, unknown, ...(reasons.size > 0 && { why: [...reasons].join('; ') }) }),
  };
}
