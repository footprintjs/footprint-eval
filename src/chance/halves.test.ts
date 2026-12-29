import { describe, expect, it } from 'vitest';

import { chanceOfShift, shiftMayBeChance, type Numbered } from './index.js';

const slower: Numbered = { before: [1, 2, 3], after: [4, 5, 6] };
const times = <One>(count: number, one: One): One[] => Array.from({ length: count }, () => one);

/** The same chance the long way: every way in which luck could share out the numbers of a question, counted one by one. */
function allWays({ before, after }: Numbered): readonly Numbered[] {
  const all = [...before, ...after];
  return Array.from({ length: 2 ** all.length }, (_, pick) => pick).map((pick) => ({ after: all.filter((_, i) => pick & (1 << i)), before: all.filter((_, i) => !(pick & (1 << i))) })).filter((way) => way.after.length === after.length);
}
const highIn = ({ before, after }: Numbered): number => {
  const sorted = [...before, ...after].sort((a, b) => a - b);
  const [from] = [...new Set(sorted)].slice(1).map((value) => ({ value, off: Math.abs(2 * sorted.indexOf(value) - sorted.length) })).sort((a, b) => a.off - b.off);
  return from === undefined ? 0 : after.filter((value) => value >= from.value).length;
};

describe('how often luck alone shifts the numbers so far', () => {
  // Worked out by hand: 3 of 6 runs can lie in the higher half in 20 ways, and one way is all three.
  it.each([
    ['one question, three runs each', [slower], 2 / 20],
    ['two such questions', [slower, slower], 2 / 400],
    ['one run each, eight times', times(8, { before: [1], after: [2] }), 2 / 256],
    ['nothing to compare', [], 1],
    ['always the same number', [{ before: [2, 2], after: [2, 2] }], 1],
  ])('%s: %#', (_, questions, chance) => expect(chanceOfShift(questions, 'more')).toBeCloseTo(chance, 12));

  it('is the same the long way, also with equal numbers and more runs on one side', () => {
    const questions: readonly Numbered[] = [{ before: [1, 1, 2, 2], after: [2, 2, 3] }, { before: [5, 1], after: [5, 5, 5, 1] }, { before: [1, 2, 3], after: [0, 9] }];
    for (const some of [[questions[0]!], [questions[1]!], [questions[2]!], questions.slice(1)]) {
      const seen = some.reduce((sum, one) => sum + highIn(one), 0);
      const sums = some.map((one) => allWays(one).map(highIn)).reduce((a, b) => a.flatMap((x) => b.map((y) => x + y)));
      for (const [to, isAsFar] of [['more', (sum: number) => sum >= seen], ['less', (sum: number) => sum <= seen]] as const) expect(chanceOfShift(some, to)).toBeCloseTo(Math.min((2 * sums.filter(isAsFar).length) / sums.length, 1), 10);
    }
  });

  it('looks at the direction it is asked for', () => {
    expect(chanceOfShift([slower], 'less')).toBe(1);
    expect(chanceOfShift([{ before: slower.after, after: slower.before }], 'less')).toBeCloseTo(2 / 20, 12);
  });

  it('compares a question only with itself, so more runs of a slow question do not make a version slow', () => {
    const [quick, slow] = [[1, 1.1, 1.2], [9, 9.1, 9.2]];
    expect(shiftMayBeChance([{ before: quick, after: quick }, { before: slow, after: [...slow, ...slow, ...slow] }], 'more')).toBe(true);
  });

  it('copes with many runs and many questions', () => {
    const many = Array.from({ length: 1000 }, (_, i) => i);
    expect(chanceOfShift([{ before: many, after: many }], 'more')).toBeCloseTo(1, 1);
    expect(chanceOfShift(times(300, slower), 'more')).toBeLessThan(1e-9);
  });
});

it('gives a version that did not change a false alarm in at most 1 of 100 comparisons, when five numbers share the one time in 20', () => {
  // A small generator, so that it comes out the same every time.
  let seed = 7;
  const random = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const alarms = Array.from({ length: 4000 }, () => {
    const questions = Array.from({ length: 6 }, () => { const own = random() * 5; const runs = (): number[] => Array.from({ length: 3 }, () => own + random()); return { before: runs(), after: runs() }; });
    return !shiftMayBeChance(questions, 'more', 5) || !shiftMayBeChance(questions, 'less', 5);
  }).filter(Boolean).length;
  expect(alarms / 4000).toBeLessThan(0.013);
  expect(alarms).toBeGreaterThan(0);
});
