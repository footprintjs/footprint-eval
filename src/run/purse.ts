import { numbersOf, type Prices } from '../numbers/index.js';
import { readRecording, recordingsIn } from '../recording/index.js';

/** What the runs in the folder have cost so far. */
export interface Purse {
  /** Counts a run that was made. It gives back why its cost is not known, if it is not. A run that failed counts at least as much as the dearest one before it, because nobody knows what its last call cost. */
  readonly count: (file: unknown) => string | undefined;
  readonly spent: () => number;
  /** Would another run that costs as much as the dearest one so far still fit below the limit? */
  readonly hasRoom: () => boolean;
  readonly dearest: () => number;
}

/** Keeps the sum of everything that was spent, also for the questions that come first in a conversation. */
export function purseFor(prices: Prices, limit = Infinity): Purse {
  let [spent, dearest] = [0, 0];
  return {
    count: (file) => {
      const read = recordingsIn(file).map(readRecording);
      const runs = read.flatMap((one) => (typeof one === 'string' ? [] : [one]));
      const { dollars, notKnown } = numbersOf(runs, prices, read.length - runs.length);
      const known = dollars?.together ?? 0;
      const isKnown = dollars?.isAll === true;
      const hasFailed = runs.some(({ failed }) => failed);
      const counted = isKnown ? known : Math.max(known, dearest);
      spent += counted;
      dearest = Math.max(dearest, counted);
      return isKnown || hasFailed ? undefined : notKnown.map(({ what }) => what).join('; ');
    },
    spent: () => spent,
    hasRoom: () => spent + dearest <= limit,
    dearest: () => dearest,
  };
}
