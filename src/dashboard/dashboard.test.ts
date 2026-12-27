import { describe, expect, it } from 'vitest';

import type { CaseResult, Column, Verdicts } from '../judge/index.js';
import type { Cell, Verdict } from '../strategy/index.js';
import { dataOf, type Version } from './data.js';
import { percent, signed, worst } from './words.js';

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
    expect(first).toMatchObject({ name: 'A', about: '', runs: 2, remarks: [] });
    expect(first!.rows.map(({ id }) => id)).toEqual(['b', 'a']);
    expect(first!.rows[1]).toEqual({ id: 'a', question: 'a?', runs: [{ answer: 'answer a', cells: [{ verdict: 'good', word: 'right', why: 'why correctness' }, { verdict: 'good', word: 'good', why: 'why tone' }] }] });
  });

  it('works from an evaluation that was kept in a file', () => expect(dataOf({ versions: [JSON.parse(JSON.stringify(version('A')))] })).toEqual(dataOf({ versions: [version('A')] })));

  it('names what was left out and what broke down, and nothing in a file can turn the direction of that sentence', () => {
    const failed: Cell = { ...cell('tone', 'cannot tell'), failed: true, why: '\u202eno key' };
    const { versions: [first] } = dataOf({ versions: [version('A', { cases: [one('a', 'right', [cell('correctness', 'good'), failed])], columns: [column('correctness', 1, 0, 0), column('tone', 0, 0, 1, { failed: 1 })], refused: [{ at: 0, why: 'not a saved recording' }] })] });
    expect(first!.remarks).toEqual(['tone: 0 runs good, 0 bad, 1 cannot tell. It broke down in 1 run, first: \\u{202e}no key', 'File 1 was not read: not a saved recording.']);
  });

  it('tells two cases with one question apart, everywhere on the page', () => {
    const [one] = evaluation().cases;
    const { versions: [first, second] } = dataOf({ versions: [version('A', { cases: [{ ...one!, id: 'x' }, { ...one!, id: 'y', question: 'Other?' }] }), version('B', { cases: [{ ...one!, id: 'z' }] })] });
    expect([first!.rows, second!.rows].map((rows) => rows.map(({ question }) => question))).toEqual([[`${one!.question} (x)`, 'Other?'], [`${one!.question} (z)`]]);
  });

  it('says that nothing was judged, also when there are runs that ask something else', () => {
    const { versions: [first] } = dataOf({ versions: [version('A', { cases: [], unmatched: ['r1'] })] });
    expect([first!.runs, first!.remarks[0]]).toEqual([0, 'No saved run of this version asks any of these questions.']);
  });

  it('counts a run once, although its question is in two cases', () => {
    const [one] = evaluation().cases;
    expect(dataOf({ versions: [version('A', { cases: [{ ...one!, id: 'x' }, { ...one!, id: 'y' }] })] }).versions[0]!.runs).toBe(new Set(one!.runs.map(({ runId }) => runId)).size);
  });

  it('writes out what could turn the direction of our own words behind a name', () => {
    const data = dataOf({ versions: [version('A\u202eb', { columns: [column('correctness', 1, 1, 0), column('t\u202eo', 1, 1, 0)] })] });
    expect([data.versions[0]!.name, data.columns[1]]).toEqual(['A\\u{202e}b', 't\\u{202e}o']);
  });

  it('says which verdicts may differ next time', () => {
    const { versions: [first] } = dataOf({ versions: [version('A', { columns: [column('correctness', 1, 1, 0), column('tone', 1, 1, 0, { sameEveryTime: false })] })] });
    expect(first!.remarks).toEqual([expect.stringContaining('Asked again, it may say something else')]);
  });

  it.each<[string, unknown, string]>([
    ['no versions', [], 'at least one version'],
    ['something else than a list', { name: 'A' }, 'must be a list'],
    ['a version without a name', [version(' ')], 'needs a name'],
    ['two of one name', [version('A'), version('A')], 'the same name'],
    ['two names that look the same on the page', [version('A\u202e'), version('A\\u{202e}')], 'the same name'],
    ['an evaluation of an older footprint-eval', [{ name: 'A', evaluation: { cases: [] } }], 'Judge it again'],
    ['one id with two different questions', [version('A'), version('B', { cases: [{ ...evaluation().cases[0]!, question: 'Something else?' }] })], 'case "a" asks something else in "B" than in "A"'],
    ['versions judged by different strategies', [version('A'), version('B', { columns: [column('correctness', 1, 1, 0)] })], '"B" was judged by other strategies than "A"'],
  ])('refuses %s', (_, versions, message) => expect(() => dataOf({ versions: versions as Version[] })).toThrow(message));
});

describe('words', () => {
  it.each<[Verdict, string, string]>([['good', 'right', '✓ right'], ['bad', 'wrong', '✕ wrong'], ['cannot tell', 'not tested', '? not tested'], ['bad', 'warns', '! warns'], ['good', 'no warning', '– no warning']])('%s, %s: %s', (verdict, word, text) => expect(signed({ verdict, word })).toBe(text));

  it('shows the worst of several runs, and how many are like it', () => {
    const row = (...verdicts: Verdict[]) => ({ id: 'a', question: 'a?', runs: verdicts.map((verdict) => ({ cells: [cell('tone', verdict)] })) });
    expect(worst(row('good', 'bad', 'bad', 'cannot tell'), 0)).toBe('✕ bad, 2 of 3 and 1 cannot tell');
    expect(worst(row('good', 'cannot tell'), 0)).toBe('? cannot tell, 1 of 2');
    expect(worst(row('good'), 0)).toBe('✓ good');
  });

  it('rounds no objection away, and none up to all', () => expect([percent(1, 300), percent(299, 300), percent(0, 300), percent(300, 300), percent(0, 0)]).toEqual([1, 99, 0, 100, 0]));
});
