/** A file in the wrong version, from the files to what a person reads. Real runs with a scripted model. */
import { Agent } from 'agentfootprint';
import { mock } from 'agentfootprint/providers';
import { describe, expect, it } from 'vitest';

import { saved } from '../examples/saved.js';
import { dataOf } from '../src/dashboard/data.js';
import { changesText, compareVersions, evaluate, evaluationText, mayRelease, type Case } from '../src/index.js';

const cases: readonly Case[] = [{ id: 'north', question: 'How hot is North?', expect: { says: ['41'] } }, { id: 'south', question: 'How hot is South?', expect: { says: ['67'] } }];
const facts: Readonly<Record<string, string>> = { 'How hot is North?': '41', 'How hot is South?': '67' };
/** Model `a` gets South wrong. */
const runs = async (model: 'a' | 'b'): Promise<readonly unknown[]> => {
  const ask = (question: string) => saved(Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, reply: model === 'a' ? '41' : facts[question]! }), model }).system('x').build(), question);
  return Promise.all(Array.from({ length: 5 }, () => Object.keys(facts)).flat().map(ask));
};
const [old, now] = [await runs('a'), await runs('b')];
// The second run, which asks about South.
const mixed = [now[0], old[1], ...now.slice(2)];
const what = 'llm.model is "a" there and "b" in the others (file 2)';

describe('one old file among the new ones', () => {
  it('is named, and no case that rests on it is called fixed without that remark', async () => {
    const changes = await compareVersions({ cases, before: old, after: mixed });
    expect(changes.after.mixUps).toEqual([expect.objectContaining({ at: [1], of: 10, field: 'llm.model', here: '"a"', others: '"b"', cases: ['south'], isOtherVersion: true })]);
    const lines = changesText(changes).split('\n');
    expect(lines[1]).toBe(`1 of 10 files of the new version has the set-up of the old version: ${what}.`);
    expect(lines.find((line) => line.startsWith('fixed'))).toMatch(/^fixed +south \(0 of 5 right before, 4 of 5 now\).*1 of 5 runs of the new version has another set-up$/);
    expect(lines.find((line) => line.includes('north'))).not.toContain('another set-up');
  });
  it('speaks against a release, in either version', async () => {
    const why = async (before: readonly unknown[], after: readonly unknown[]) => {
      const { why: against, notes } = await mayRelease(await compareVersions({ cases, before, after }));
      // Said once, and not as a note too.
      expect(notes.join()).not.toContain('set-up');
      return against;
    };
    expect(await why(old, now)).toEqual([]);
    expect(await why(old, mixed)).toEqual([`1 of 10 files of the new version has the set-up of the old version: ${what}.`]);
    expect(await why([old[0], now[1], ...old.slice(2)], now)).toEqual(['1 of 10 files of the old version has the set-up of the new version: llm.model is "b" there and "a" in the others (file 2).']);
  });
  it('is named when one version is judged alone, in the report and on the page', async () => {
    const evaluation = await evaluate({ cases, runs: mixed });
    const text = evaluationText(evaluation);
    expect(text).toContain(`\n1 of 10 files has another set-up: ${what}.\n`);
    expect(text).toMatch(/\nwrong +south \(1 of 5\): .*\[1 of 5 runs has another set-up\]\n/);
    expect(dataOf({ versions: [{ name: 'new', evaluation }] }).versions[0]!.remarks).toContain(`1 of 10 files has another set-up: ${what}. The result of south rests on it.`);
  });
  it('is only a note when no other version is there to compare it with, because some agents are built anew for every question', async () => {
    const good = [...now.slice(1), ...(await runs('a')).slice(0, 1)];
    expect(await mayRelease(await evaluate({ cases, runs: good }))).toMatchObject({ isOk: true, notes: ['1 of 10 files has another set-up: llm.model is "a" there and "b" in the others (file 10).'] });
  });
});

describe('a version that is compared with itself', () => {
  const same = 'Both versions describe the same set-up. If you changed something that a run does not write down, such as the code of a tool, this is no mistake.';
  it('is named, also when the files are other ones', async () => {
    for (const after of [old, await runs('a')]) {
      const changes = await compareVersions({ cases, before: old, after });
      expect(changesText(changes).split('\n')[1]).toBe(same);
      expect((await mayRelease(changes)).notes).toContain(same);
    }
  });
  it('is not what two models are', async () => expect(await compareVersions({ cases, before: old, after: now })).not.toHaveProperty('sameSetUp'));
});
