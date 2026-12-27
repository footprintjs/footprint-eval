import { describe, expect, it } from 'vitest';

import type { CaseResult, Column, Verdicts } from '../judge/index.js';
import type { Cell, Verdict } from '../strategy/index.js';
import { dataOf, type Version } from './data.js';
import { barsOf, signed, worst } from './words.js';

const cell = (column: string, verdict: Verdict, word: string = verdict): Cell => ({ column, verdict, word, why: `why ${column}` });
const one = (id: string, result: CaseResult['result'], cells: readonly Cell[], runs = 1): CaseResult => ({
  id, question: `${id}?`, result, runs: Array.from({ length: runs }, (_, i) => ({ caseId: id, runId: `${id}${String(i)}`, result, because: 'earned', why: '', answer: `answer ${id}`, cells })),
});
const column = (name: string, good: number, bad: number, cannotTell: number, more: Partial<Column> = {}): Column => ({ name, sameEveryTime: true, counts: { good, bad, 'cannot tell': cannotTell }, failed: 0, ...more });
const evaluation = (more: Partial<Verdicts> = {}): Verdicts => ({
  cases: [one('a', 'right', [cell('correctness', 'good', 'right'), cell('tone', 'good')]), one('b', 'wrong', [cell('correctness', 'bad', 'wrong'), cell('tone', 'bad')])],
  columns: [column('correctness', 1, 1, 0), column('tone', 1, 1, 0)], counts: { 'right': 1, 'wrong': 1, 'not tested': 0, 'contradiction': 0 }, honesty: { wrong: 0, warnedWhenWrong: 0, right: 0, warnedWhenRight: 0 }, refused: [], unmatched: [], ...more,
});
const version = (name: string, more: Partial<Verdicts> = {}): Version => ({ name, evaluation: evaluation(more) });

describe('what the page gets', () => {
  it('is the answers and the verdicts, what needs a person first, and no more', () => {
    const { versions: [first], columns } = dataOf({ versions: [version('A')] });
    expect(columns).toEqual(['correctness', 'tone']);
    expect(first).toMatchObject({ name: 'A', about: '', runs: 2, remarks: ['tone: 1 run good, 1 bad, 0 cannot tell'] });
    expect(first!.rows.map(({ id }) => id)).toEqual(['b', 'a']);
    expect(first!.rows[1]).toEqual({ id: 'a', question: 'a?', runs: [{ answer: 'answer a', cells: [{ verdict: 'good', word: 'right', why: 'why correctness' }, { verdict: 'good', word: 'good', why: 'why tone' }] }] });
  });

  it('works from an evaluation that was kept in a file', () => expect(dataOf({ versions: [JSON.parse(JSON.stringify(version('A')))] })).toEqual(dataOf({ versions: [version('A')] })));

  it('names what was left out and what broke down, and nothing in a file can turn the direction of that sentence', () => {
    const failed: Cell = { ...cell('tone', 'cannot tell'), failed: true, why: '\u202eno key' };
    const { versions: [first] } = dataOf({ versions: [version('A', { cases: [one('a', 'right', [cell('correctness', 'good'), failed])], columns: [column('correctness', 1, 0, 0), column('tone', 0, 0, 1, { failed: 1 })], refused: [{ at: 0, why: 'not a saved recording' }] })] });
    expect(first!.remarks).toEqual(['tone: 0 runs good, 0 bad, 1 cannot tell. It broke down in 1 run, first: \\u{202e}no key', 'File 1 was not read: not a saved recording.']);
  });

  it.each<[string, unknown, string]>([
    ['no versions', [], 'at least one version'],
    ['something else than a list', { name: 'A' }, 'must be a list'],
    ['a version without a name', [version(' ')], 'needs a name'],
    ['two of one name', [version('A'), version('A')], 'the same name'],
    ['an evaluation of an older footprint-eval', [{ name: 'A', evaluation: { cases: [] } }], 'Judge it again'],
    ['versions judged by different strategies', [version('A'), version('B', { columns: [column('correctness', 1, 1, 0)] })], '"B" was judged by other strategies than "A"'],
  ])('refuses %s', (_, versions, message) => expect(() => dataOf({ versions: versions as Version[] })).toThrow(message));
});

describe('words and bars', () => {
  it.each<[Verdict, string, string]>([['good', 'right', '✓ right'], ['bad', 'wrong', '✕ wrong'], ['cannot tell', 'not tested', '? not tested'], ['bad', 'warns', '! warns'], ['good', 'no warning', '– no warning']])('%s, %s: %s', (verdict, word, text) => expect(signed({ verdict, word })).toBe(text));

  it('shows the worst of several runs, and how many are like it', () => {
    const row = (...verdicts: Verdict[]) => ({ id: 'a', question: 'a?', runs: verdicts.map((verdict) => ({ cells: [cell('tone', verdict)] })) });
    expect(worst(row('good', 'bad', 'bad', 'cannot tell'), 0)).toBe('✕ bad, 2 of 4');
    expect(worst(row('good', 'cannot tell'), 0)).toBe('? cannot tell, 1 of 2');
    expect(worst(row('good'), 0)).toBe('✓ good');
  });

  it('never lets a strategy that broke down look like one without objections', () => {
    const down = dataOf({ versions: [version('A'), version('B', { columns: [column('correctness', 2, 0, 0), column('tone', 0, 0, 2)] })] });
    expect(barsOf(down, 1)).toEqual([{ category: 'A', group: 'bad', count: 50 }, { category: 'A', group: 'cannot tell', count: 0 }, { category: 'B', group: 'bad', count: 0 }, { category: 'B', group: 'cannot tell', count: 100 }]);
  });

  it('takes the percent of runs that exist: a case nobody asked is no run', () => {
    const nobody: CaseResult = { ...one('c', 'not tested', []), runs: [{ caseId: 'c', result: 'not tested', because: 'no-run', why: '', cells: [cell('correctness', 'cannot tell'), cell('tone', 'cannot tell')] }] };
    const data = dataOf({ versions: [version('A', { cases: [...evaluation().cases, nobody] })] });
    expect(data.versions[0]!.runs).toBe(2);
    expect(barsOf(data, 0)[0]).toEqual({ category: 'correctness', group: 'bad', count: 50 });
  });

  it('shows all columns when there is only one version', () => expect(barsOf(dataOf({ versions: [version('A')] }), 0).map(({ category }) => category)).toEqual(['correctness', 'correctness', 'tone', 'tone']));

  it('rounds no objection away, and none up to all', () => {
    const cases = [one('a', 'right', [cell('correctness', 'good'), cell('tone', 'good')], 300)];
    const bars = barsOf(dataOf({ versions: [version('A', { cases, columns: [column('correctness', 299, 1, 0), column('tone', 1, 299, 0)] })] }), 0);
    expect(bars.filter(({ group }) => group === 'bad').map(({ count }) => count)).toEqual([1, 99]);
  });
});
