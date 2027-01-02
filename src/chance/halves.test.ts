import { describe, expect, it } from 'vitest';

import { chanceOfShift, clearShift, wayOf, type Numbered } from './index.js';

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
/** How much a question counts: 10 for half as much again, and up to 40 when both halves have three runs or more. */
const weightIn = (one: Numbered): number => {
  const { sorted, from } = cutIn(one);
  const [low, high] = [sorted.filter((value) => value < from!), sorted.filter((value) => value >= from!)];
  const [a, b] = [low[Math.floor(low.length / 2)]!, high[Math.ceil(high.length / 2) - 1]!];
  const steps = Math.round((10 * Math.log(b / a)) / Math.log(1.5));
  return Math.max(1, Math.min(steps, low.length > 2 && high.length > 2 ? 40 : 10));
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
    const questions: readonly Numbered[] = [{ before: [1, 1, 2, 2], after: [2, 2, 3] }, { before: [5, 1], after: [5, 5, 5, 1] }, { before: [1, 2, 3], after: [0, 9] }, { before: [2, 3, 4.2], after: [2.1, 4, 4.4, 60] }, { before: [0.1, 2, 2.4], after: [2.1, 2.3, 2.6] }];
    for (const some of [[questions[0]!], [questions[1]!], [questions[2]!], [questions[3]!], questions.slice(1, 3), questions.slice(2, 4), [questions[0]!, questions[4]!]]) {
      const weighed = (one: Numbered) => (way: Numbered): number => highIn(way) * weightIn(one);
      const seen = some.reduce((sum, one) => sum + weighed(one)(one), 0);
      const sums = some.map((one) => allWays(one).map(weighed(one))).reduce((a, b) => a.flatMap((x) => b.map((y) => x + y)));
      for (const [to, isAsFar] of [['more', (sum: number) => sum >= seen], ['less', (sum: number) => sum <= seen]] as const) expect(chanceOfShift(some, to)).toBeCloseTo(Math.min((2 * sums.filter(isAsFar).length) / sums.length, 1), 10);
    }
  });

  it('counts numbers below zero like their mirror image above it', () => {
    const turned = ({ before, after }: Numbered): Numbered => ({ before: before.map((one) => -one), after: after.map((one) => -one) });
    const questions: readonly Numbered[] = [{ before: [1, 2, 3, 4], after: [9, 10, 11, 12] }, { before: [5, 1, 1.5], after: [5.1, 5.2, 1.1] }, { before: [3, 3.1], after: [3.2, 2.9] }];
    expect(chanceOfShift(questions.map(turned), 'less')).toBeCloseTo(chanceOfShift(questions, 'more'), 12);
  });

  it('knows a shift across zero, where nothing is so many times as much', () => {
    const across: Numbered = { before: [-3, -2, -1, -2.5, 0], after: [1, 2, 3, 2.5, 4] };
    expect(clearShift([across])).toBe('more');
    expect(chanceOfShift([across, { before: [1, 1.01], after: [1.02, 1] }], 'more')).toBeLessThan(0.05);
  });

  it('looks at the direction it is asked for', () => {
    expect(chanceOfShift([slower], 'less')).toBe(1);
    expect(chanceOfShift([{ before: slower.after, after: slower.before }], 'less')).toBeCloseTo(2 / 20, 12);
  });

  it('compares a question only with itself, so more runs of a slow question do not make a version slow', () => {
    const [quick, slow] = [[1, 1.1, 1.2], [9, 9.1, 9.2]];
    expect(clearShift([{ before: quick, after: quick }, { before: slow, after: [...slow, ...slow, ...slow] }])).toBeUndefined();
  });

  it('does not let many questions that hardly moved drown a few that became much slower', () => {
    const [slow, still] = [times(4, { before: [1, 2, 3, 4, 5], after: [31, 32, 33, 34, 35] }), times(20, { before: [1.1, 1.2, 1.3], after: [1.01, 1.02, 1.03] })];
    expect(chanceOfShift([...slow, ...still], 'more')).toBeLessThan(0.001);
  });

  it('still counts a question that hardly moved, beside one that moved a thousand times as far', () => {
    // The far one did not change, and counts 10. By luck one of its new runs is high 4 times in 6, and both are once in 6.
    const chance = chanceOfShift([{ before: [1, 1000], after: [2, 999] }, ...times(9, { before: [1], after: [1.01] })], 'more');
    // At least as high as seen: one of them and all nine near questions, or both of them.
    expect(chance).toBeCloseTo(2 * ((4 / 6) * 0.5 ** 9 + 1 / 6), 9);
  });

  it('does not let one run that hung hide that everything else became twice as slow, or make one more call', () => {
    const [slow, calls] = [Array.from({ length: 12 }, (_, i) => ({ before: [i === 0 ? 62 : 2 + i / 10], after: [4 + i / 5] })), times(12, { before: [2], after: [3] })];
    expect(clearShift(slow, 5)).toBe('more');
    expect(clearShift([{ before: [40], after: [3] }, ...calls.slice(1)], 5)).toBe('more');
    // Of nothing it is infinitely more, and that counts 10 too.
    expect(clearShift([{ before: [40], after: [1] }, ...times(11, { before: [0], after: [1] })], 5)).toBe('more');
  });

  it('copes with many runs and many questions', () => {
    const many = Array.from({ length: 1000 }, (_, i) => i);
    expect(chanceOfShift([{ before: many, after: many }], 'more')).toBeCloseTo(1, 1);
    expect(chanceOfShift(times(300, slower), 'more')).toBeLessThan(1e-9);
  });
});

describe('which way one question went', () => {
  it.each<[string, Numbered, 'more' | 'less' | undefined]>([
    ['one run each', { before: [1], after: [2] }, 'more'],
    ['the other way round', { before: [2], after: [1] }, 'less'],
    ['always the same number', { before: [2, 2], after: [2] }, undefined],
    ['the same numbers', { before: [1, 2], after: [2, 1] }, undefined],
    ['one old run that went in circles', { before: [1, 1, 1, 1, 40], after: [2, 2, 2, 2, 2] }, 'more'],
    // The middle run is 1 in both, and still the new version makes a second call more often.
    ['a second call more often', { before: [1, 1, 1, 1, 1], after: [1, 1, 1, 2, 2] }, 'more'],
    ['the same share of more runs', { before: [1, 3], after: [1, 1, 3, 3] }, undefined],
  ])('%s', (_, question, way) => expect(wayOf(question)).toBe(way));

  it('is the clear way in at least one question whenever there is a clear way', () => {
    let seed = 11;
    const random = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const whole = (most: number): number => Math.floor(random() * most);
    let clear = 0;
    for (let at = 0; at < 6000; at++) {
      const push = whole(3);
      const runs = (more: number): number[] => Array.from({ length: 1 + whole(9) }, () => (random() < 0.1 ? 40 : 1 + whole(3) + more));
      const questions = Array.from({ length: 1 + whole(4) }, () => ({ before: runs(0), after: runs(push) }));
      const way = clearShift(questions);
      if (way === undefined) continue;
      clear++;
      expect(questions.map(wayOf)).toContain(way);
    }
    expect(clear).toBeGreaterThan(500);
  });
});

it('gives a version that did not change a false alarm in at most 1 of 100 comparisons, when five numbers share the one time in 20', () => {
  // A small generator, so that it comes out the same every time.
  let seed = 7;
  const random = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const alarms = Array.from({ length: 4000 }, () => {
    const questions = Array.from({ length: 6 }, () => { const own = random() * 5; const runs = (): number[] => Array.from({ length: 3 }, () => own + random()); return { before: runs(), after: runs() }; });
    return clearShift(questions, 5) !== undefined;
  }).filter(Boolean).length;
  expect(alarms / 4000).toBeLessThan(0.013);
  expect(alarms).toBeGreaterThan(0);
});
