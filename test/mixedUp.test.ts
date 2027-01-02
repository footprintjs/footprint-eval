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
const runs = async (as: 'a' | 'b', model: string = as): Promise<readonly unknown[]> => {
  const ask = (question: string) => saved(Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, reply: as === 'a' ? '41' : facts[question]! }), model }).system('x').build(), question);
  return Promise.all(Array.from({ length: 5 }, () => Object.keys(facts)).flat().map(ask));
};
const [old, now] = [await runs('a'), await runs('b')];
// The second run, which asks about South.
const mixed = [now[0], old[1], ...now.slice(2)];
const what = 'llm.model is "a" there and "b" in the others (file 2)';

describe('one old file among the new ones', () => {
  it('is named, and no case that rests on it is called fixed without that remark', async () => {
    const changes = await compareVersions({ cases, before: old, after: mixed });
    expect(changes.after.mixUps).toEqual([expect.objectContaining({ at: [1], of: 10, field: 'llm.model', here: '"a"', others: '"b"', cases: ['south'], otherVersion: 'these' })]);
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
  it('is named in the old version too, beside each case that rests on it', async () => {
    const text = changesText(await compareVersions({ cases, before: [old[0], now[1], ...old.slice(2)], after: now }));
    expect(text.split('\n')[1]).toBe('1 of 10 files of the old version has the set-up of the new version: llm.model is "b" there and "a" in the others (file 2).');
    expect(text).toMatch(/\nfixed +south .*1 of 5 runs of the old version has another set-up\n/);
  });
  it('stops a release whatever the order of the files, also when half or most of them are old ones', async () => {
    for (const after of [[...old.slice(0, 5), ...now.slice(5)], [...now.slice(5), ...old.slice(0, 5)], [...old.slice(0, 8), ...now.slice(8)]]) {
      const { isOk, why } = await mayRelease(await compareVersions({ cases, before: old, after }));
      expect([isOk, why.filter((one) => one.includes('the old version: llm.model') || one.includes('the others do not: llm.model'))]).toEqual([false, [expect.any(String)]]);
    }
  });
  it('is only a note when it describes neither version, whichever of the two it is in', async () => {
    const third = [(await runs('a', 'c'))[0]];
    for (const [before, after, whose] of [[[...old.slice(1), ...third], now, 'old'], [old, [...now.slice(1), ...third], 'new']] as const) {
      const found = await compareVersions({ cases, before, after });
      expect(found[whose === 'old' ? 'before' : 'after'].mixUps).toEqual([expect.objectContaining({ cases: ['north'] })]);
      const { why, notes } = await mayRelease(found);
      expect([why, notes]).toEqual([[], [expect.stringMatching(`^1 of 10 files of the ${whose} version has another set-up: llm\\.model is "c" there`)]]);
    }
  });
  it('and not when its text only fits the question, or has the day in it', async () => {
    const built = (system: (question: string, day: number) => string, many: readonly (readonly [string, number, number])[]) => Promise.all(many.flatMap(([id, times, day]) => Array.from({ length: times }, () => {
      const { question } = cases.find((one) => one.id === id)!;
      return saved(Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, reply: facts[question]! }), model: 'm' }).system(system(question, day)).build(), question);
    })));
    const fits = (question: string) => `Answer this: ${question}`;
    const today = (_: string, day: number) => `Today is ${String(day)} January.`;
    for (const [before, after] of [
      [await built(fits, [['north', 3, 1], ['south', 2, 1]]), await built(fits, [['south', 3, 1], ['north', 2, 1]])],
      [await built(today, [['north', 3, 1], ['south', 3, 1], ['north', 2, 2], ['south', 2, 2]]), await built(today, [['north', 5, 2], ['south', 5, 2]])],
    ]) expect((await mayRelease(await compareVersions({ cases, before: before!, after: after! }))).why).toEqual([]);
  });
  describe('when the text fits the question', () => {
    /** One file for each: the question, the model and the system text. */
    const files = (many: readonly (readonly [id: 'north' | 'south', model: 'a' | 'b', text: string])[]) => Promise.all(many.map(([id, model, text]) => {
      const { question } = cases.find((one) => one.id === id)!;
      return saved(Agent.create({ provider: mock({ thinkingMs: 0, chunkDelayMs: 0, reply: facts[question]! }), model }).system(text).build(), question);
    }));
    type One = Parameters<typeof files>[0][number];
    const five = (...one: One): readonly One[] => Array.from({ length: 5 }, () => one);
    const look = async (before: readonly One[], after: readonly One[]) => {
      const changes = await compareVersions({ cases, before: await files(before), after: await files(after) });
      const { isOk, why, notes } = await mayRelease(changes);
      return { isOk, why, notes, text: changesText(changes), same: changes.sameSetUp };
    };
    const guess = [...five('north', 'a', 'Guess. North.'), ...five('south', 'a', 'Guess. South.')];
    const see = [...five('north', 'a', 'Look. North.'), ...five('south', 'a', 'Look. South.')];

    it('an old file is named beside the files of its question, and stops the release', async () => {
      const { isOk, why, text, same } = await look(guess, [...see.slice(0, 9), guess[9]!]);
      expect([isOk, same, why]).toEqual([false, undefined, [expect.stringContaining('1 of 10 files of the new version has the set-up of the old version: systemText is "Guess. South." there and "Look. South." in the others (file 10).')]]);
      expect(text).toMatch(/south .*1 of 5 runs of the new version has another set-up/);
    });
    it('a prompt that was changed for every question is another set-up', async () => expect(await look(guess, see)).toMatchObject({ isOk: true, why: [], notes: [], same: undefined }));
    it('a question with old files only is named, and not taken for an old version, because the change may be meant for the others', async () => {
      const { isOk, same, notes } = await look(guess, [...see.slice(0, 5), ...guess.slice(5)]);
      expect([isOk, same]).toEqual([true, { notCompared: [], onlyFor: ['south'] }]);
      expect(notes).toEqual([expect.stringMatching(/^For south both versions describe the same set-up, and for other questions they do not\./)]);
    });
    it('also when the model was changed too', async () => {
      const now = see.map(([id, , text]): One => [id, 'b', text]);
      for (const at of [4, 9]) expect((await look(guess, [...now.slice(0, at), guess[at]!, ...now.slice(at + 1)])).why).toEqual([expect.stringMatching(new RegExp(`the set-up of the old version: llm\\.model is "a" there and "b" in the others \\(file ${String(at + 1)}\\)\\. Also different: .*systemText`))]);
    });
    it('old files of one question beside new ones of a question that is new', async () => {
      const { why, same } = await look(guess.slice(5), [...guess.slice(5), ...see.slice(0, 5).map(([id, , text]): One => [id, 'b', text])]);
      expect([why.filter((one) => one.includes('5 of 10 files of the new version have the set-up of the old version: llm.model')).length, same]).toEqual([1, undefined]);
    });
    it('swapped files are not called the same set-up', async () => {
      const [one, other] = [[guess[0]!, see[0]!, guess[5]!, see[5]!].map(([id, , text], at): One => [id, at % 2 === 0 ? 'a' : 'b', text]), [see[0]!, guess[0]!, see[5]!, guess[5]!].map(([id, , text], at): One => [id, at % 2 === 0 ? 'b' : 'a', text])];
      expect((await look(one, other)).same).toBeUndefined();
      expect((await look([one[0]!, one[3]!], [other[0]!, other[3]!])).same).toBeUndefined();
    });
    it('a greeting that changes by itself in both versions does not stop a release', async () => {
      const greets = (mornings: number): readonly One[] => Array.from({ length: 10 }, (_, at): One => [at % 2 === 0 ? 'north' : 'south', 'a', at < mornings ? 'Good morning.' : 'Good evening.']);
      expect((await look(greets(6), greets(4))).why).toEqual([]);
    });
    it('nine old files and one of another kind stop it, because the nine are of the old version', async () => {
      const { why } = await look(guess, [...guess.slice(0, 9), ['south', 'b', 'Guess. South.']]);
      expect(why).toEqual([expect.stringContaining('1 of 10 files of the new version differs from the old version, and the others do not: llm.model is "b" there and "a" in the others (file 10).')]);
    });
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
