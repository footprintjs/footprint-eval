import { expect, it } from 'vitest';

import { chanceOf, chanceOfSoFew, chanceOfWorse, isMostlyLess, isMostlyWorse } from './index.js';

// Worked out by hand, as with a coin.
it.each([[5, 0, 1 / 32], [4, 0, 1 / 16], [2, 1, 4 / 8], [0, 0, 1], [0, 5, 1]])('%d worse and %d better: %d', (worse, better, chance) => expect(chanceOfWorse(worse, better)).toBeCloseTo(chance, 10));
it('takes five for the worse and none for the better', () => {
  expect([isMostlyWorse(4, 0), isMostlyWorse(5, 0), isMostlyWorse(5, 1), isMostlyWorse(7, 1), isMostlyWorse(0, 9)]).toEqual([false, true, false, true, false]);
});
it('copes with many', () => expect(chanceOfWorse(2000, 2000)).toBeCloseTo(0.5, 1));

const fell = (runs: number) => ({ before: { right: runs, wrong: 0 }, after: { right: 0, wrong: runs } });
const same = { before: { right: 2, wrong: 0 }, after: { right: 3, wrong: 0 } };
// Worked out by hand: with one run on both sides it is a coin, with three it is one way out of twenty.
it.each([[[fell(1)], 1 / 2], [[fell(1), fell(1)], 1 / 4], [[fell(3)], 1 / 20], [[fell(3), fell(3)], 1 / 400], [[fell(3), same], 1 / 20], [[same], 1], [[], 1]])('so few right runs in %j: %d', (questions, chance) =>
  expect(chanceOfSoFew(questions)).toBeCloseTo(chance, 10));
it('one that rose makes up for one that fell', () => {
  const rose = { before: { right: 0, wrong: 3 }, after: { right: 3, wrong: 0 } };
  expect(isMostlyLess([fell(3), fell(3)])).toBe(true);
  expect(isMostlyLess([fell(3), fell(3), rose, rose])).toBe(false);
  expect(chanceOfSoFew([rose])).toBeCloseTo(1, 10);
});
it('agrees with the two-sided chance where both sides are alike', () => expect(chanceOf(fell(4).before, fell(4).after)).toBeCloseTo(2 * chanceOfSoFew([fell(4)]), 10));
it('is quick with a thousand questions', () => {
  const noisy = Array.from({ length: 1000 }, () => ({ before: { right: 4, wrong: 1 }, after: { right: 4, wrong: 1 } }));
  const started = performance.now();
  expect(chanceOfSoFew(noisy)).toBeCloseTo(0.5, 1);
  expect(performance.now() - started).toBeLessThan(2000);
});
