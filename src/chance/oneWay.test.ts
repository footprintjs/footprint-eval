import { expect, it } from 'vitest';

import { chanceOfWorse, isMostlyWorse } from './index.js';

// Worked out by hand, as with a coin.
it.each([[5, 0, 1 / 32], [4, 0, 1 / 16], [2, 1, 4 / 8], [0, 0, 1], [0, 5, 1]])('%d worse and %d better: %d', (worse, better, chance) => expect(chanceOfWorse(worse, better)).toBeCloseTo(chance, 10));
it('takes five for the worse and none for the better', () => {
  expect([isMostlyWorse(4, 0), isMostlyWorse(5, 0), isMostlyWorse(5, 1), isMostlyWorse(7, 1), isMostlyWorse(0, 9)]).toEqual([false, true, false, true, false]);
});
it('copes with many', () => expect(chanceOfWorse(2000, 2000)).toBeCloseTo(0.5, 1));
