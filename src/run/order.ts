import type { Case } from '../expectation/index.js';
import type { Wanted } from './types.js';

/**
 * Every run that is wanted, in the order in which they are made. All versions get a question right after each other, and another version begins each round.
 * So a slow minute, or a day on which the model is worse, meets all of them alike. And whenever it is stopped, no question was asked much more often than another.
 */
export function inTurns(cases: readonly Pick<Case, 'id' | 'question' | 'after'>[], versions: readonly string[], times: number): readonly Wanted[] {
  return Array.from({ length: times }, (_, round) => {
    const first = round % versions.length;
    const turn = [...versions.slice(first), ...versions.slice(0, first)];
    return cases.flatMap(({ id, question, after = [] }) => turn.map((version): Wanted => ({ version, id, asks: [...after, question], nth: round + 1 })));
  }).flat();
}
