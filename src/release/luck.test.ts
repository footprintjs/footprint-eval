import { expect, it } from 'vitest';

import { sortOut } from './luck.js';
import { moveOf, type Moved, type Respect } from './moves.js';

const [answers, crashes, clear]: Respect[] = [{ in: 'answers' }, { in: 'crashes' }, { in: 'column', name: 'clear' }];
/** Questions whose runs were all right before and all wrong now, or the other way round. */
const some = (many: number, { about = answers!, runs = 1, letter = 'q', isBetter = false } = {}): readonly Moved[] => {
  const [good, bad] = [{ right: runs, wrong: 0, unjudged: 0 }, { right: 0, wrong: runs, unjudged: 0 }];
  return Array.from({ length: many }, (_, at) => moveOf(`${letter}${String(at)}`, about, isBetter ? bad : good, isBetter ? good : bad));
};
const counts = (all: readonly Moved[], ignoreChance = true): number => sortOut(all, ignoreChance).counts.length;

it('counts everything that got worse, unless you let luck excuse it', () => {
  expect(sortOut(some(2), false)).toEqual({ counts: some(2), letThrough: [] });
  expect(sortOut(some(2), true)).toEqual({ counts: [], letThrough: some(2) });
  expect(sortOut(some(2, { isBetter: true }), false)).toEqual({ counts: [], letThrough: [] });
});
it('never lets one through that luck does not explain', () => {
  const sure = some(1, { runs: 5, letter: 'sure' });
  expect(sortOut([...some(1), ...sure], true)).toEqual({ counts: sure, letThrough: some(1) });
});
it('does not let a question that was surely fixed hide those that broke', () => expect(counts([...some(5), ...some(5, { runs: 5, letter: 'fixed', isBetter: true })])).toBe(5));
it('counts them all when so many got worse that luck does not explain them together', () => {
  expect([counts(some(4)), counts(some(5)), counts([...some(5), ...some(3, { letter: 'b', isBetter: true })])]).toEqual([0, 5, 0]);
});
it('looks at everything together: four that broke and four that crash are eight', () => {
  expect(counts([...some(4), ...some(4, { about: crashes!, letter: 'c' })])).toBe(8);
  expect(counts([...some(4), ...some(4, { about: clear!, letter: 'c' })])).toBe(8);
});
it('counts a question once, by its first change, however many columns say the same', () => {
  expect(counts([...some(3), ...some(3, { about: clear! })])).toBe(0);
  // Five that broke stay five, also when a column likes them better.
  expect(counts([...some(5), ...some(5, { about: clear!, isBetter: true })])).toBe(5);
});
it('takes the first change also when each kind alone would be a small matter', () => {
  const liked = { about: clear!, isBetter: true };
  expect(counts([...some(3), ...some(2, { about: crashes!, letter: 'c' }), ...some(3, liked), ...some(2, { ...liked, letter: 'c' })])).toBe(5);
});
it('looks at how far they fell, and not only at how many', () => {
  expect([counts(some(4, { runs: 3 })), counts(some(2, { runs: 3 })), counts(some(1, { runs: 3 }))]).toEqual([4, 2, 0]);
});
