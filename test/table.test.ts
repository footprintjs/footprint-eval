/** Many versions in one table, from real agents to what a person reads. */
import { describe, expect, it } from 'vitest';

import { buildAgent, newest, sameWords } from '../examples/noteAgent.js';
import { saved } from '../examples/saved.js';
import { compareMany, compareVersions, tableText } from '../src/index.js';

const cases = [
  { id: 'sent', question: 'When was refund A-1042 sent?', expect: { says: ['24 December'] } },
  { id: 'parking', question: 'When does parking open?', expect: { says: ['at 8'] } },
];
const runs = async (rule: typeof newest, model: 'small' | 'large'): Promise<readonly unknown[]> => (await Promise.all(cases.map(({ question }) => Promise.all(Array.from({ length: 6 }, () => saved(buildAgent(rule, model), question)))))).flat();
const versions = { 'small, old': await runs(newest, 'small'), 'small, new': await runs(sameWords, 'small'), 'large, old': await runs(newest, 'large'), 'large, new': await runs(sameWords, 'large') };

describe('two models times two flowcharts', () => {
  it('stand in one table, and only both together repair the first question', async () => {
    const table = await compareMany({ cases, versions });
    expect(table.cases.map(({ id, cells }) => [id, ...cells.map(({ runs: { right, wrong, notTested }, change }) => [right, wrong, notTested, change])])).toEqual([
      ['sent', [0, 6, 0, undefined], [0, 6, 0, 'still wrong'], [0, 6, 0, 'still wrong'], [6, 0, 0, 'fixed']],
      ['parking', [0, 0, 6, undefined], [6, 0, 0, 'cannot tell'], [0, 0, 6, 'cannot tell'], [6, 0, 0, 'cannot tell']],
    ]);
    expect(table).toMatchObject({ against: 'small, old', comparisons: 6, runsNeeded: 5, sameSetUps: [], versions: [{ right: 0 }, { right: 1 }, { right: 0 }, { right: 2 }].map((one) => ({ ...one, mixUps: [], refused: [], unmatched: [] })) });
    expect(JSON.parse(JSON.stringify(table))).toEqual(table);
  });
  it('makes every comparison in the table stricter, the more there are', async () => {
    const few = Object.fromEntries(Object.entries(versions).map(([name, all]) => [name, all.filter((_, at) => at % 6 !== 0)]));
    const isClear = async (some: typeof few) => (await compareMany({ cases, versions: some })).cases[0]!.cells[3]!.mayBeChance === false;
    // Never right and always right, five times each: luck does that 2 times in 252. That is less than 1 in 20 shared by six, and more than shared by eight.
    expect([await isClear(few), await isClear({ ...few, again: few['small, old']! })]).toEqual([true, false]);
  });
  it('can be compared with any of them, and agree with a comparison of two', async () => {
    const { cases: rows } = await compareMany({ cases, versions, against: 'large, new' });
    const two = await compareVersions({ cases, before: versions['large, new'], after: versions['small, new'] });
    expect(rows.map(({ cells }) => cells.find(({ version }) => version === 'small, new')!.change)).toEqual(two.cases.map(({ change }) => change));
    expect(rows[0]!.cells.map(({ change }) => change)).toEqual(['broke', 'broke', 'broke', undefined]);
  });
});
it('names one old file among the new ones, and a version that stands there twice', async () => {
  const mixed = [versions['small, old'][0], ...versions['small, new'].slice(1)];
  const text = tableText(await compareMany({ cases, versions: { old: versions['small, old'], new: mixed, again: versions['small, old'] } }));
  expect(text).toContain('"new": 1 of 12 files has another set-up: memories[0].retrieval is "newest" there and "same-words" in the others (file 1). The result of sent rests on it.');
  expect(text).toContain('"old" and "again": Both versions describe the same set-up.');
});
it('leaves out what cannot be read, and says so', async () => {
  const text = tableText(await compareMany({ cases, versions: { old: [{}, ...versions['small, old']], new: versions['large, new'] } }));
  expect(text).toContain('File 1 of the "old" version was not read: not a saved recording.');
});
