import { describe, expect, it } from 'vitest';

import type { CaseResult, Judged } from '../judge/index.js';
import type { Verdict } from '../strategy/index.js';
import { columnChanges } from './columns.js';

const of = (verdict: Verdict, times: number): Verdict[] => Array<Verdict>(times).fill(verdict);
/** One case whose runs have these verdicts in the column "tone", and nothing to say in the others. */
const one = (tone: readonly Verdict[], others: readonly string[] = [], more: Partial<Judged> = {}): CaseResult => ({
  id: 'a', question: 'a?', result: 'right',
  runs: tone.map((verdict, i): Judged => ({
    caseId: 'a', runId: `r${String(i)}`, result: 'right', because: 'earned', why: '',
    cells: [...['correctness', 'honesty', ...others].map((column) => ({ column, verdict: 'cannot tell' as const, word: '', why: '' })), { column: 'tone', verdict, word: verdict, why: '' }], ...more,
  })),
});
const toneOf = (before: CaseResult, after: CaseResult) => columnChanges(before, after).at(-1);

describe('one case in one column', () => {
  it.each<[Verdict[], Verdict[], object]>([
    [of('good', 5), of('bad', 5), { change: 'worse', mayBeChance: false }],
    [of('bad', 5), of('good', 5), { change: 'better', mayBeChance: false }],
    [of('good', 5), [...of('good', 4), 'bad'], { change: 'worse', mayBeChance: true }],
    [of('good', 5), of('good', 2), { change: 'same' }],
    [of('good', 5), of('cannot tell', 5), { change: 'cannot tell' }],
    [of('cannot tell', 5), of('bad', 5), { change: 'cannot tell' }],
    // What cannot be told counts neither way.
    [of('good', 4), [...of('good', 2), ...of('cannot tell', 3)], { change: 'same', after: { good: 2, bad: 0, cannotTell: 3 } }],
  ])('%j -> %j', (before, after, expected) => {
    const change = toneOf(one(before), one(after))!;
    expect(change).toMatchObject({ column: 'tone', ...expected });
    expect('mayBeChance' in change).toBe('mayBeChance' in expected);
  });

  it('leaves out correctness, which is the change of the case itself', () => expect(columnChanges(one(['good']), one(['good'])).map(({ column }) => column)).toEqual(['honesty', 'tone']));

  it('does not count a run that does not exist', () => {
    const { runId: _, ...none } = one(['cannot tell']).runs[0]!;
    expect(toneOf({ ...one([]), runs: [none] }, one(['good']))).toMatchObject({ change: 'cannot tell', before: { good: 0, bad: 0, cannotTell: 0 } });
  });

  it('asks for more the more columns there are, because one of many looks worse by luck', () => {
    // From 5 of 5 to 0 of 5 happens by luck in 1 of 126 comparisons. Shared among six columns that is enough, among seven it is not.
    const names = (count: number): string[] => Array.from({ length: count }, (_, i) => `other ${String(i)}`);
    expect(toneOf(one(of('good', 5), names(4)), one(of('bad', 5), names(4)))).toMatchObject({ mayBeChance: false });
    expect(toneOf(one(of('good', 5), names(5)), one(of('bad', 5), names(5)))).toMatchObject({ mayBeChance: true });
  });
});
