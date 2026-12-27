import { describe, expect, it } from 'vitest';

import type { CaseChange, ColumnChange } from '../compare/index.js';
import type { CaseResult, Column } from '../judge/index.js';
import type { Cell, Verdict } from '../strategy/index.js';
import { columnLines, objections, shifts } from './columns.js';

const cell = (column: string, verdict: Verdict, why = 'so', more: Partial<Cell> = {}): Cell => ({ column, verdict, word: verdict, why, ...more });
const one = (...runs: readonly (readonly Cell[])[]): CaseResult => ({ id: 'a', question: 'a?', result: 'right', runs: runs.map((cells, i) => ({ caseId: 'a', runId: String(i), result: 'right', because: 'earned', why: '', cells })) });
const column = (name: string, more: Partial<Column> = {}): Column => ({ name, sameEveryTime: true, counts: { 'good': 2, 'bad': 1, 'cannot tell': 0 }, failed: 0, ...more });

describe('what strategies object to in a case', () => {
  it('is counted, with the first reason, and only for those you brought', () => {
    const runs = one([cell('correctness', 'bad'), cell('tone', 'good'), cell('short', 'good')], [cell('correctness', 'bad'), cell('tone', 'bad', 'rude'), cell('short', 'cannot tell')], [cell('correctness', 'bad'), cell('tone', 'bad', 'cold'), cell('short', 'good')]);
    expect(objections(runs)).toEqual(['tone: bad in 2 of 3, rude']);
    const mostlyDown = one([cell('tone', 'bad', 'rude')], [cell('tone', 'cannot tell')], [cell('tone', 'cannot tell')], [cell('tone', 'good')]);
    expect(objections(mostlyDown)).toEqual(['tone: bad in 1 of 2 and 2 cannot tell, rude']);
  });
  it('is cut when a judge writes a page', () => expect(objections(one([cell('tone', 'bad', 'x'.repeat(5000))]))[0]).toMatch(/^tone: bad in 1 of 1, x{199}…$/));
});

describe('one line for a whole column', () => {
  it('leaves out the built-in ones, which have lines of their own', () => expect(columnLines({ columns: [column('correctness'), column('honesty'), column('tone')], cases: [] })).toEqual(['tone: 2 runs good, 1 bad, 0 cannot tell']));
  it('names the version, and warns when the verdict may differ next time', () =>
    expect(columnLines({ columns: [column('tone', { sameEveryTime: false })], cases: [] }, 'old')).toEqual(['tone, old version: 2 runs good, 1 bad, 0 cannot tell. Asked again, it may say something else']));
  it('says how often the strategy itself broke down, and why at first', () => {
    const cases = [one([cell('short', 'cannot tell', 'other', { failed: true }), cell('tone', 'cannot tell', 'not failed')], [cell('tone', 'cannot tell', '429', { failed: true })])];
    expect(columnLines({ columns: [column('tone', { failed: 1 })], cases })[0]).toBe('tone: 2 runs good, 1 bad, 0 cannot tell. It broke down in 1 run, first: 429');
  });
});

it('a comparison names the columns that got worse or better, and counts warnings for honesty', () => {
  const shift = (name: string, change: ColumnChange['change'], more: Partial<ColumnChange> = {}): ColumnChange => ({ column: name, change, before: { good: 5, bad: 0, cannotTell: 0 }, after: { good: 1, bad: 2, cannotTell: 2 }, ...more });
  const columns = [shift('honesty', 'worse'), shift('tone', 'worse', { mayBeChance: true }), shift('short', 'better', { mayBeChance: false }), shift('x', 'same'), shift('y', 'cannot tell')];
  expect(shifts({ columns } as unknown as CaseChange)).toEqual([
    'honesty worse (0 of 5 with a warning before, 2 of 3 with a warning now and 2 not checked)',
    'tone worse (5 of 5 good before, 1 of 3 good now and 2 cannot tell, may be chance)',
    'short better (5 of 5 good before, 1 of 3 good now and 2 cannot tell)',
  ]);
});
