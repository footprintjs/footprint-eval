import { describe, expect, it } from 'vitest';

import type { MixUp } from '../mixUp/index.js';
import { mixUpLine, mixUpLines, mixUpRemarks, restsOn, sameSetUpLines } from './mixUps.js';

const one: MixUp = { at: [1], runs: ['r1'], of: 10, field: 'llm.model', here: '"a"', others: '"b"', also: [], cases: ['south'] };
const named = (many: number, letter = 'c') => Array.from({ length: many }, (_, i) => `${letter}${String(i)}`);

describe('mixUpLine', () => {
  it.each<[string, Partial<MixUp>, string, string]>([
    ['one file', {}, '', '1 of 10 files has another set-up: llm.model is "a" there and "b" in the others (file 2).'],
    ['two files', { at: [1, 4] }, '', '2 of 10 files have another set-up: llm.model is "a" there and "b" in the others (files 2 and 5).'],
    ['one of the other version', { otherVersion: 'these' }, 'new', '1 of 10 files of the new version has the set-up of the old version: llm.model is "a" there and "b" in the others (file 2).'],
    ['one of the other version, among the old ones', { otherVersion: 'these', at: [1, 2] }, 'old', '2 of 10 files of the old version have the set-up of the new version: llm.model is "a" there and "b" in the others (files 2 and 3).'],
    ['when most are of the other version', { otherVersion: 'the others' }, 'new', '1 of 10 files of the new version differs from the old version, while most do not: llm.model is "a" there and "b" in the others (file 2).'],
    ['further fields', { also: ['x', 'y, z'] }, '', '1 of 10 files has another set-up: llm.model is "a" there and "b" in the others (file 2). Also different: x and y, z.'],
  ])('%s', (_, more, whose, text) => expect(mixUpLine({ ...one, ...more }, whose)).toBe(text));
  it('names five, and says how many more there are', () => {
    expect(mixUpLine({ ...one, at: [0, 1, 2, 3, 4] })).toContain('(files 1, 2, 3, 4 and 5)');
    expect(mixUpLine({ ...one, at: [0, 1, 2, 3, 4, 5, 6] })).toContain('(files 1, 2, 3, 4, 5 and 2 more)');
  });
});

it('mixUpLines and mixUpRemarks say nothing when nothing is mixed, or when an older version made the evaluation', () => expect([mixUpLines(), mixUpLines([]), mixUpRemarks(), mixUpRemarks([])]).toEqual([[], [], [], []]));
it('mixUpRemarks also names the questions, with a comma in a name as it is', () => {
  expect(mixUpRemarks([{ ...one, cases: ['Berlin, Germany'] }])).toEqual([`${mixUpLine(one)} The result of Berlin, Germany rests on it.`]);
  expect(mixUpRemarks([{ ...one, cases: named(7) }])[0]).toMatch(/The result of c0, c1, c2, c3, c4 and 2 more rests on it\.$/);
  expect(mixUpRemarks([{ ...one, cases: [] }])).toEqual([mixUpLine(one)]);
});

it('sameSetUpLines names what was not compared', () => {
  const rest = 'If you changed something that a run does not write down, such as the code of a tool, this is no mistake.';
  expect(sameSetUpLines(undefined)).toEqual([]);
  expect(sameSetUpLines({ notCompared: [] })).toEqual([`Both versions describe the same set-up. ${rest}`]);
  expect(sameSetUpLines({ notCompared: ['x', 'y'] })).toEqual([`Both versions describe the same set-up, apart from what was not compared, because it can change by itself, is hidden, or is known of one version only (x and y). ${rest}`]);
});

it('restsOn counts the runs of a case that come from such files', () => {
  const result = { runs: [{ runId: 'r1' }, { runId: 'r2' }, { runId: 'r3' }, {}] } as never;
  expect(restsOn(result, [one])).toEqual(['1 of 4 runs has another set-up']);
  expect(restsOn(result, [one, { ...one, runs: ['r3', 'x'] }], 'old')).toEqual(['2 of 4 runs of the old version have another set-up']);
  for (const mixUps of [undefined, [], [{ ...one, runs: ['x'] }]]) expect(restsOn(result, mixUps)).toEqual([]);
});
