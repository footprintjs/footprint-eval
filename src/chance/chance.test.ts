import { describe, expect, it } from 'vitest';

import { chanceOf, mayBeChance, runsNeeded } from './index.js';

const runs = (right: number, of: number) => ({ right, wrong: of - right });

describe('how often luck alone makes such a difference', () => {
  // Worked out by hand: all orders in which the wrong runs could fall, and how many are at least this uneven.
  it.each([
    [runs(5, 5), runs(0, 5), 2 / 252],
    [runs(5, 5), runs(0, 1), 1 / 6],
    [runs(2, 2), runs(0, 1), 1 / 3],
    [runs(3, 3), runs(0, 3), 2 / 20],
    [runs(5, 5), runs(4, 5), 1],
    [runs(3, 5), runs(3, 5), 1],
    // Equally likely both ways round, which rounding must not hide.
    [runs(2, 5), runs(2, 8), 1],
  ])('%j and %j: %d', (before, after, chance) => {
    expect(chanceOf(before, after)).toBeCloseTo(chance, 10);
    expect(chanceOf(after, before)).toBeCloseTo(chance, 10);
  });

  it('shows nothing when a side has no runs', () => expect(chanceOf(runs(0, 0), runs(5, 5))).toBe(1));

  it('copes with many runs', () => {
    expect(chanceOf(runs(900, 1000), runs(900, 1000))).toBeCloseTo(1, 6);
    expect(chanceOf(runs(900, 1000), runs(100, 1000))).toBeLessThan(1e-9);
  });
});

it('calls a difference more than luck only when luck makes it in fewer than 1 of 20', () => {
  expect(mayBeChance(runs(5, 5), runs(0, 5))).toBe(false);
  expect(mayBeChance(runs(4, 4), runs(0, 4))).toBe(false);
  expect(mayBeChance(runs(3, 3), runs(0, 3))).toBe(true);
  // Exactly 1 of 20.
  expect(mayBeChance(runs(1, 1), runs(0, 19))).toBe(false);
  expect(mayBeChance(runs(5, 5), runs(0, 1))).toBe(true);
  expect(mayBeChance(runs(5, 5), runs(2, 5))).toBe(true);
});

it('shares out the one time in 20 when several things are looked at', () => {
  // 1 of 126, against 1 of 120 and 1 of 140.
  expect(mayBeChance(runs(5, 5), runs(0, 5), 6)).toBe(false);
  expect(mayBeChance(runs(5, 5), runs(0, 5), 7)).toBe(true);
  // Exactly 1 of 20, and exactly 1 of 40.
  expect(mayBeChance(runs(1, 1), runs(0, 39), 2)).toBe(false);
  expect(mayBeChance(runs(1, 1), runs(0, 19), 2)).toBe(true);
});

it('gives an agent that did not change a false alarm in at most 3 of 100 comparisons, however often it is right', () => {
  const choose = (n: number, k: number): number => (k === 0 ? 1 : (choose(n - 1, k - 1) * n) / k);
  const odds = (n: number, k: number, p: number): number => choose(n, k) * p ** k * (1 - p) ** (n - k);
  for (const n of [4, 5, 8, 10]) {
    for (let p = 0.05; p < 1; p += 0.05) {
      let alarms = 0;
      for (let a = 0; a <= n; a++) for (let b = 0; b <= n; b++) if (!mayBeChance(runs(a, n), runs(b, n))) alarms += odds(n, a, p) * odds(n, b, p);
      expect(alarms).toBeLessThan(0.03);
    }
  }
});

it.each([[1, 4], [6, 5], [7, 6], [1000, 9]])('runsNeeded: with %d comparisons it takes %d runs of every question, and one less is not enough', (among, times) => {
  expect(runsNeeded(among)).toBe(times);
  expect([times, times - 1].map((of) => mayBeChance(runs(0, of), runs(of, of), among))).toEqual([false, true]);
});
