import { describe, expect, it } from 'vitest';

import { chanceOfShift, shiftMayBeChance, type Numbered } from './index.js';

const slower: Numbered = { before: [1, 2, 3], after: [4, 5, 6] };
const times = <One>(count: number, one: One): One[] => Array.from({ length: count }, () => one);

/** The same chance the long way: every way in which luck could share out the numbers of a question, counted one by one. */
function allWays({ before, after }: Numbered): readonly Numbered[] {
  const all = [...before, ...after];
  return Array.from({ length: 2 ** all.length }, (_, pick) => pick).map((pick) => ({ after: all.filter((_, i) => pick & (1 << i)), before: all.filter((_, i) => !(pick & (1 << i))) })).filter((way) => way.after.length === after.length);
}
const cutIn = ({ before, after }: Numbered) => {
  const sorted = [...before, ...after].sort((a, b) => a - b);
  const [from] = [...new Set(sorted)].slice(1).map((value) => ({ value, off: Math.abs(2 * sorted.indexOf(value) - sorted.length) })).sort((a, b) => a.off - b.off);
  return { sorted, from: from?.value };
};
const highIn = (one: Numbered): number => { const { from } = cutIn(one); return from === undefined ? 0 : one.after.filter((value) => value >= from).length; };
/** How far apart the middles of the two halves lie. */
const apartIn = (one: Numbered): number => {
  const { sorted, from } = cutIn(one);
  if (from === undefined) return 0;
  const [low, high] = [sorted.filter((value) => value < from), sorted.filter((value) => value >= from)];
  return high[Math.floor(high.length / 2)]! - low[Math.floor((low.length - 1) / 2)]!;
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
      const widest = Math.max(...some.map(apartIn));
      const weighed = (one: Numbered) => (way: Numbered): number => highIn(way) * Math.max(Math.round((10 * apartIn(one)) / widest), 1);
      const seen = some.reduce((sum, one) => sum + weighed(one)(one), 0);
      const sums = some.map((one) => allWays(one).map(weighed(one))).reduce((a, b) => a.flatMap((x) => b.map((y) => x + y)));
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

  it('does not let many questions that hardly moved drown a few that became much slower', () => {
    const [slow, still] = [times(4, { before: [1, 2, 3, 4, 5], after: [31, 32, 33, 34, 35] }), times(20, { before: [1.1, 1.2, 1.3], after: [1.01, 1.02, 1.03] })];
    expect(chanceOfShift([...slow, ...still], 'more')).toBeLessThan(0.001);
  });

  it('still counts a question that hardly moved, beside one that moved a thousand times as far', () => {
    // The far one did not change. By luck one of its new runs is high 4 times in 6, and both are once in 6.
    const chance = chanceOfShift([{ before: [1, 1000], after: [2, 999] }, ...times(9, { before: [1], after: [1.01] })], 'more');
    // At least as high as seen: one of them and all nine near questions, or both of them.
    expect(chance).toBeCloseTo(2 * ((4 / 6) * 0.5 ** 9 + 1 / 6), 9);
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
