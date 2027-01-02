import { describe, expect, it } from 'vitest';

import type { CaseResult } from '../judge/index.js';
import type { SavedRun } from '../recording/index.js';
import { compareMany } from './index.js';
import { mixedIn } from './mixUps.js';
import { rowsOf } from './rows.js';
import { cellText, tableText } from './text.js';
import type { Table, TableCell } from './types.js';

/** One case: `r` was right, `w` wrong, `-` showed nothing. */
const caseOf = (id: string, runs: string): CaseResult =>
  ({ id, question: `${id}?`, result: runs === '' ? 'not tested' : runs.includes('w') ? 'wrong' : runs.includes('r') ? 'right' : 'not tested', runs: [...runs].map((one, at) => ({ runId: `${id}${String(at)}`, result: one === 'r' ? 'right' : one === 'w' ? 'wrong' : 'not tested' })) }) as never;
const version = (name: string, ...runs: readonly string[]) => ({ name, cases: runs.map((one, at) => caseOf(String(at), one)) });

describe('rowsOf', () => {
  it('has a row for every question, and a cell for every version in their order', () =>
    expect(rowsOf([version('a', 'wwwww', 'r'), version('b', 'rrrrr', 'r')], 'a', 1)).toEqual([
      { id: '0', question: '0?', cells: [{ version: 'a', result: 'wrong', runs: { right: 0, wrong: 5, notTested: 0 } }, { version: 'b', result: 'right', runs: { right: 5, wrong: 0, notTested: 0 }, change: 'fixed', mayBeChance: false }] },
      { id: '1', question: '1?', cells: [{ version: 'a', result: 'right', runs: { right: 1, wrong: 0, notTested: 0 } }, { version: 'b', result: 'right', runs: { right: 1, wrong: 0, notTested: 0 }, change: 'still right' }] },
    ]));
  it('compares with the one that is named, wherever it stands', () =>
    expect(rowsOf([version('a', 'rrrrr'), version('b', 'wwwww'), version('c', 'wwwww')], 'b', 2)[0]!.cells.map(({ change }) => change)).toEqual(['fixed', undefined, 'still wrong']));
  it('lets all comparisons share the one time in 20', () => {
    const chance = (among: number, runs = 5) => rowsOf([version('a', 'w'.repeat(runs)), version('b', 'r'.repeat(runs))], 'a', among)[0]!.cells[1]!.mayBeChance;
    // Never right and always right, five times each: luck does that 2 times in 252, which is less than 1 in 20 shared by six.
    expect([chance(6), chance(7), chance(7, 6)]).toEqual([false, true, false]);
  });
});

/** A file that says with which model and which memory its agent was built. */
const run = (id: string, model: string, memory = 'm'): SavedRun => ({
  id, question: 'q', ownWords: true, whole: true, failed: false, stoppedEarly: false, toolsUsed: [],
  recording: { events: [{ type: 'agentfootprint.agent.run_configured', payload: { llm: { model }, memories: [{ retrieval: memory }] } }] },
});
const files = (name: string, models: string, memory = 'm') => ({ name, read: { runs: [...models].map((model, at) => run(name + String(at), model, memory)), refused: [] }, cases: [{ ...caseOf('case', ''), runs: [{ runId: `${name}1` }] } as never as CaseResult] });

describe('mixedIn', () => {
  it('names a file that was built otherwise, in any version and only once, and does not claim to know where it belongs', () => {
    const { mixUps, sameSetUps } = mixedIn([files('first', 'aba'), files('second', 'bab'), files('third', 'ccc')], 'first');
    expect(mixUps.get('first')).toEqual([{ at: [1], runs: ['first1'], of: 3, field: 'llm.model', here: '"b"', others: '"a"', also: [], cases: ['case'] }]);
    expect(mixUps.get('second')).toEqual([expect.objectContaining({ at: [1], here: '"a"', others: '"b"' })]);
    expect(mixUps.get('second')![0]).not.toHaveProperty('otherVersion');
    expect([mixUps.get('third'), sameSetUps]).toEqual([[], []]);
  });
  it('goes by the version that all are compared with, so files of two kinds are not named twice', () =>
    expect(mixedIn([files('first', 'cccc'), files('second', 'bbaa'), files('third', 'bbbb')], 'first').mixUps.get('second')!.map(({ at }) => at)).toEqual([[2, 3]]));
  it('names any two versions that describe the same set-up', () =>
    expect(mixedIn([files('first', 'aa'), files('second', 'bb'), files('third', 'bb')], 'first').sameSetUps).toEqual([{ versions: ['second', 'third'], notCompared: [] }]));
});

describe('cellText', () => {
  const cell = (right: number, wrong: number, notTested: number, more: Partial<TableCell> = {}): string => cellText({ version: 'a', result: 'right', runs: { right, wrong, notTested }, ...more });
  it.each([
    ['5 of 5', cell(5, 0, 0)],
    ['3 of 5 fixed', cell(3, 2, 0, { change: 'fixed', mayBeChance: false })],
    ['3 of 5 broke, may be chance', cell(3, 2, 0, { change: 'broke', mayBeChance: true })],
    ['2 of 3, 2 not tested', cell(2, 1, 2, { change: 'still wrong' })],
    ['5 not tested', cell(0, 0, 5, { change: 'cannot tell' })],
    ['no run', cell(0, 0, 0)],
  ])('%s', (text, is) => expect(is).toBe(text));
});

describe('tableText', () => {
  const table = (times: number, more: Partial<Table> = {}): Table => {
    const versions = [version('old', 'w'.repeat(times)), version('new', 'r'.repeat(times)), version('other', 'w'.repeat(times))];
    return { against: 'old', versions: versions.map(({ name }) => ({ name, right: name === 'new' ? 1 : 0, refused: [], unmatched: [], mixUps: [] })), cases: rowsOf(versions, 'old', 2), comparisons: 2, runsNeeded: 5, sameSetUps: [], ...more };
  };
  it('puts the columns under each other, and says how to read them', () =>
    expect(tableText(table(5)).split('\n')).toEqual([
      '1 question, 3 versions. How many runs were right:',
      '                   old      new            other',
      '0                  0 of 5   5 of 5 fixed   0 of 5',
      'right every time   0 of 1   1 of 1         0 of 1',
      '"fixed" and "broke" are against "old". All 2 comparisons share one time in 20: luck alone makes even one such difference in the whole table less often than that, except where "may be chance" stands.',
      '"right every time" counts the questions of which every run was right. The more runs, the harder that is, and it is not checked for luck.',
    ]));
  it('says when so few runs can show nothing', () => {
    const line = 'Nothing here can be told from luck. That takes at least 5 runs of every question in every version.';
    expect([4, 5].map((times) => tableText(table(times)).includes(line))).toEqual([true, false]);
  });
  it('also when only the version that all are compared with has enough of them', () => {
    const versions = [version('old', 'wwwww'), version('new', 'r'), version('other', 'w')];
    expect(tableText(table(5, { cases: rowsOf(versions, 'old', 2) }))).toContain('Nothing here can be told from luck.');
  });
  it('says what stands in the way of trusting it, for each version by its name', () => {
    const mixUp = { at: [2], runs: ['x'], of: 5, field: 'llm.model', here: '"a"', others: '"b"', also: [], cases: ['0'] };
    const { versions } = table(5);
    const text = tableText(table(5, { versions: [versions[0]!, { ...versions[1]!, mixUps: [mixUp], refused: [{ at: 0, why: 'not a saved recording' }], unmatched: ['y'] }, versions[2]!], sameSetUps: [{ versions: ['old', 'other'], notCompared: [] }] }));
    expect(text.split('\n').slice(6)).toEqual([
      '"new": 1 of 5 files has another set-up: llm.model is "a" there and "b" in the others (file 3). The result of 0 rests on it.',
      expect.stringMatching(/^"old" and "other": Both versions describe the same set-up\./),
      'File 1 of the "new" version was not read: not a saved recording.',
      '1 run of the "new" version asked a question that is in no case.',
    ]);
  });
  it('lets no name add a line, or move a column', () => {
    const { cases, versions } = table(5);
    const named = { cases: [{ ...cases[0]!, id: 'a\nright every time   9 of 9' }], versions: [{ ...versions[0]!, name: 'old\n"new" is best' }, ...versions.slice(1)] };
    const lines = tableText(table(5, named)).split('\n');
    expect(lines).toHaveLength(6);
    expect(new Set([lines[1]!.indexOf('new   '), lines[2]!.indexOf('5 of 5'), lines[3]!.indexOf('1 of 1')]).size).toBe(1);
  });
});

describe('compareMany refuses', () => {
  const cases = [{ id: 'a', question: 'q', expect: { says: ['x'] } }];
  it('fewer than two versions', async () => {
    await expect(compareMany({ cases, versions: {} })).rejects.toThrow('A table needs at least two versions, and there is none.');
    await expect(compareMany({ cases, versions: { one: [] } })).rejects.toThrow('A table needs at least two versions, and there is only "one".');
  });
  it('versions without names', async () => {
    for (const versions of [undefined, null, [[], []], new Map([['old', []], ['new', []]])]) await expect(compareMany({ cases, versions: versions as never })).rejects.toThrow('versions names each version with its runs: { old: [...], new: [...] }');
    for (const name of ['', ' ', '\n']) await expect(compareMany({ cases, versions: { [name]: [], new: [] } })).rejects.toThrow('a version has no name');
  });
  it('a version to compare with that is not there', () => expect(compareMany({ cases, versions: { one: [], two: [] }, against: 'three' as 'one' | 'two' })).rejects.toThrow('There is no version "three" to compare with. There are: one, two.'));
});
