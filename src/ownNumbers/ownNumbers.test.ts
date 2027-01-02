import { describe, expect, it } from 'vitest';

import type { CaseResult } from '../judge/index.js';
import type { NumberKind, Strategy } from '../strategy/index.js';
import { byQuestion, usualOf } from './byQuestion.js';
import { ownChanges, ownNumbers } from './index.js';

type Value = number | undefined;
/** One case, and the number that the strategy `n` gave in each of its runs. */
const caseOf = (id: string, values: readonly Value[], more: Partial<CaseResult> = {}): CaseResult =>
  ({ id, question: `${id}?`, result: 'right', runs: values.map((number, at) => ({ caseId: id, runId: `${id}${String(at)}`, cells: [{ column: 'correctness' }, { column: 'n', ...(number !== undefined && { number }) }] })), ...more }) as never;
const n = (number?: NumberKind): readonly Strategy[] => [{ name: 'n', judge: () => ({ verdict: 'good', why: 'so' }), ...(number && { number }) }];
const five = (value: Value): readonly Value[] => Array.from({ length: 5 }, () => value);

describe('byQuestion', () => {
  it('keeps the questions apart, also the same words after something else', () => {
    const found = byQuestion([caseOf('a', [1, 2]), caseOf('b', [3], { question: 'a?', after: ['x'] })], 'n');
    expect([...found]).toEqual([['["a?"]', { values: [1, 2], missing: 0 }], ['["a?","x"]', { values: [3], missing: 0 }]]);
  });
  it('counts a run that belongs to two cases once, with the average of both looks', () => {
    const twice = { ...caseOf('a', [4, undefined]), id: 'b' };
    expect([...byQuestion([caseOf('a', [2, 3]), twice], 'n').values()]).toEqual([{ values: [3, 3], missing: 0 }]);
  });
  it('counts it once also when only one of the two cases says what came before', () => {
    const late = { ...caseOf('a', [1, 2], { after: ['x'] }), id: 'late' };
    const any = caseOf('a', [1, 2, 5]);
    for (const cases of [[late, any], [any, late]]) expect(Object.fromEntries(byQuestion(cases, 'n'))).toEqual({ '["a?","x"]': { values: [1, 2], missing: 0 }, '["a?"]': { values: [5], missing: 0 } });
  });
  it('counts the runs without the number, and no case that nobody asked', () => {
    const nobody = { ...caseOf('b', []), runs: [{ caseId: 'b', cells: [] }] } as never;
    expect([...byQuestion([caseOf('a', [1, undefined, undefined]), nobody], 'n').values()]).toEqual([{ values: [1], missing: 2 }]);
  });
});
it('usualOf lets every question count the same, however often it was asked', () => expect(usualOf([[10, 10, 10, 10], [0]])).toBe(5));
it('and takes numbers whose sum is too large', () => expect(usualOf([[1e308, 1e308]])).toBe(1e308));

describe('ownNumbers', () => {
  it('says what is usual, how far it goes, and on how many runs it rests', () =>
    expect(ownNumbers([caseOf('a', [1, 3]), caseOf('b', [0, 0, undefined])], n({ unit: 'points', better: 'more' }))).toEqual([{ name: 'n', unit: 'points', better: 'more', usual: 1, least: 0, most: 3, runs: 4, notKnown: 1 }]));
  it('lets every question count the same', () => expect(ownNumbers([caseOf('a', [10, 10, 10]), caseOf('b', [0])], n({}))[0]!.usual).toBe(5));
  it('never takes a number that is not known for 0', () => expect(ownNumbers([caseOf('a', [undefined, undefined])], n({}))).toEqual([{ name: 'n', runs: 0, notKnown: 2 }]));
  it('is there when a run has one, also when the strategy does not say what it counts, and not otherwise', () => {
    expect(ownNumbers([caseOf('a', [undefined, 2])], n())).toEqual([{ name: 'n', usual: 2, least: 2, most: 2, runs: 1, notKnown: 1 }]);
    expect(ownNumbers([caseOf('a', [undefined])], n())).toEqual([]);
    expect(ownNumbers([caseOf('a', [undefined])], n(), [caseOf('a', [1])])).toEqual([{ name: 'n', runs: 0, notKnown: 1 }]);
  });
});

describe('ownChanges', () => {
  const change = (before: readonly CaseResult[], after: readonly CaseResult[], beside?: number) => ownChanges(before, after, n({ better: 'more' }), beside)[0]!;
  it('says which way it went, and when luck would rarely do that', () => {
    expect(change([caseOf('a', five(1)), caseOf('b', five(2))], [caseOf('a', five(3)), caseOf('b', five(4))])).toEqual({ name: 'n', better: 'more', before: 1.5, after: 3.5, change: 'more', questions: { thisWay: 2, of: 2 }, mayBeChance: false });
    expect(change([caseOf('a', five(3))], [caseOf('a', five(1))])).toMatchObject({ change: 'less', mayBeChance: false });
    expect(change([caseOf('a', [1, 2])], [caseOf('a', [2, 3])])).toMatchObject({ change: 'more', mayBeChance: true });
  });
  it('works below zero and across it', () => {
    expect(change([caseOf('a', five(-4))], [caseOf('a', five(-1))])).toMatchObject({ before: -4, after: -1, change: 'more', mayBeChance: false });
    expect(change([caseOf('a', five(2))], [caseOf('a', five(-2))])).toMatchObject({ change: 'less', mayBeChance: false });
  });
  it('is the same when nothing differs, also by a last digit, and for 0', () => {
    for (const [old, now] of [[[0.1 + 0.2, 0.3], [0.3, 0.3]], [[0, 0], [0, 0]], [[-0.1 - 0.2, -0.3], [-0.3, -0.3]]] as const) expect(change([caseOf('a', old)], [caseOf('a', now)]).change).toBe('same');
  });
  it('shares the one time in 20 with every other number that is compared', () => {
    const [old, now] = [[caseOf('a', five(1))], [caseOf('a', five(2))]];
    // 2 of 252 by luck. That is less than 1 of 20 shared by 6, and more than shared by 7.
    expect([0, 5, 6].map((beside) => change(old, now, beside).mayBeChance)).toEqual([false, false, true]);
    const seven = Array.from({ length: 7 }, (_, at): Strategy => ({ name: `n${String(at)}`, judge: () => ({ verdict: 'good', why: 'so' }) }));
    const wide = (cases: readonly CaseResult[]) => cases.map((one) => ({ ...one, runs: one.runs.map((run) => ({ ...run, cells: seven.map(({ name }) => ({ column: name, number: run.cells[1]!.number })) })) })) as never;
    expect(ownChanges(wide(old), wide(now), seven).every(({ mayBeChance }) => mayBeChance)).toBe(true);
  });
  it('does not call a version better that has no number in its bad runs', () => {
    const [old, now] = [[caseOf('a', five(1)), caseOf('b', five(1))], [caseOf('a', five(2)), caseOf('b', [2, 2, undefined, undefined, undefined])]];
    expect(change(old, now)).toMatchObject({ change: 'more', mayBeChance: true });
    expect(change(now, old)).toMatchObject({ change: 'less', mayBeChance: true });
    // One of many changes nothing.
    expect(change(old, [caseOf('a', five(2)), caseOf('b', [2, 2, 2, 2, undefined])])).toMatchObject({ change: 'more', mayBeChance: false });
    // A question that only crashes now speaks against it as well, and is in none of the averages.
    expect(change([...old, caseOf('c', five(9))], [caseOf('a', five(2)), caseOf('b', five(2)), caseOf('c', five(undefined))])).toMatchObject({ before: 1, after: 2, leftOut: 1, questions: { thisWay: 2, of: 3 }, mayBeChance: true });
    // One of which neither version ever had the number does not.
    expect(change([...old, caseOf('c', five(undefined))], [caseOf('a', five(2)), caseOf('b', five(2)), caseOf('c', five(undefined))])).toMatchObject({ leftOut: 1, mayBeChance: false });
  });
  it('is not turned round by one run far away from all others', () =>
    expect(change([caseOf('a', [1, 1, 1, 1, 900]), caseOf('b', five(1))], [caseOf('a', five(2)), caseOf('b', five(2))])).toMatchObject({ change: 'more', mayBeChance: false, questions: { thisWay: 2, of: 2 } }));
  it('is not clear when more questions went the other way, however much one of them counts', () => {
    const letters = [...'bcdef'];
    const [old, now] = [[caseOf('a', five(-0.01)), ...letters.map((id) => caseOf(id, five(100)))], [caseOf('a', five(0.01)), ...letters.map((id) => caseOf(id, five(95)))]];
    expect(change(old, now)).toMatchObject({ change: 'less', mayBeChance: true, questions: { thisWay: 5, of: 6 } });
    // As many as the other way are enough.
    expect(change([caseOf('a', five(-0.01)), caseOf('b', five(100))], [caseOf('a', five(0.01)), caseOf('b', five(95))])).toMatchObject({ change: 'more', questions: { thisWay: 1, of: 2 } });
  });
  it('shares it in the check for missing numbers too', () => {
    const [old, now] = [[caseOf('a', five(1))], [caseOf('a', [2, 2, 2, 2, 2, 2, undefined])]];
    expect([0, 6].map((beside) => change(old, now, beside).mayBeChance)).toEqual([false, true]);
  });
  it('asks in that check too whether more questions went the other way', () => {
    const old = [caseOf('a', [5, 3, 5, 1, 3, 4, 2]), caseOf('b', [4, 2, 5, 2, 1, 2, 1]), caseOf('c', [4, 3, 2, 2, 2, 3, 3])];
    const now = (missing: Value) => [caseOf('a', [22, 23, 22, 20, 24, 22, 22]), caseOf('b', [5, 5, 4, 2, missing, missing, missing]), caseOf('c', [3, 5, 2, 5, 2, missing, missing])];
    expect([5, undefined].map((missing) => change(old, now(missing)))).toEqual([expect.objectContaining({ change: 'more', mayBeChance: false }), expect.objectContaining({ change: 'more', mayBeChance: true, questions: { thisWay: 3, of: 3 } })]);
  });
  it('is not known when no question has the number in both', () => {
    expect(change([caseOf('a', five(1))], [caseOf('a', five(undefined))])).toEqual({ name: 'n', better: 'more', change: 'not known' });
    expect(change([caseOf('a', five(1))], [caseOf('b', five(1))])).toEqual({ name: 'n', better: 'more', change: 'not known' });
  });
  it('has nothing to say about a strategy that counts nothing', () => expect(ownChanges([caseOf('a', five(undefined))], [caseOf('a', five(undefined))], n())).toEqual([]));
});
