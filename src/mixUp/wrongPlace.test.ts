/** Many made-up comparisons: every kind of change, with and without files in the wrong place. */
import { describe, expect, it } from 'vitest';

import type { SavedRun } from '../recording/index.js';
import { mixUpsBetween, type Read } from './index.js';

/** Which model and which text each of the three questions gets. The same letter is the same one. */
interface Built {
  readonly models: string;
  readonly texts: string;
}
/** The same, with whole texts. */
type Written = Pick<Built, 'models'> & { readonly texts: string | readonly string[] };
const fileOf = (id: string, model: string, text: string, question: number): SavedRun => ({
  id, question: String(question), ownWords: true, whole: true, failed: false, stoppedEarly: false, toolsUsed: [],
  recording: { events: [
    { type: 'agentfootprint.agent.run_configured', payload: { llm: { model } } },
    { type: 'agentfootprint.context.injected', payload: { slot: 'system-prompt', source: 'base', rawContent: text } },
    { type: 'agentfootprint.stream.llm_start', payload: {} },
  ] },
});
/** So many files for every question, in their order. Those in `wrong` are built like `other`. */
const version = (built: Written, times: number, other = built, wrong: readonly number[] = []): Read => ({
  runs: Array.from({ length: 3 * times }, (_, at) => { const [question, { models, texts }] = [Math.floor(at / times), wrong.includes(at) ? other : built]; return fileOf(String(at), models[question]!, texts[question]!, question); }),
  refused: [],
});
/** The files that a release is stopped for, in the old version and in the new one. */
function named(old: Read, now: Read): readonly [string, string] {
  const { before, after } = mixUpsBetween(old, now, { before: [], after: [] });
  const placesIn = (some: typeof before): string => some.filter(({ otherVersion }) => otherVersion !== undefined).flatMap(({ at }) => at).sort((a, b) => a - b).join();
  return [placesIn(before), placesIn(after)];
}
const isNothing = (one: readonly string[]): boolean => one.every((files) => files === '');

type Two = readonly [Built, Built];
const models = ['aaa', 'bbb', 'aaB', 'aaC', 'bbB', 'bbC', 'aBC', 'aBD', 'bba'];
const texts = ['ggg', 'lll', 'ghi', 'lmn', 'ghn'];
const comparisons: readonly Two[] = models.flatMap((was) => models.flatMap((is) => texts.flatMap((before) => texts.map((after): Two => [{ models: was, texts: before }, { models: is, texts: after }])))).filter(([old, now]) => old.models !== now.models || old.texts !== now.texts);
const chooses = (letters: string): boolean => new Set(letters).size > 1;
/** Both choose by the question or none of them does, and what is new was nowhere before. */
const isClear = (was: string, is: string): boolean => chooses(was) === chooses(is) && [...was].every((one, at) => one === is[at] || (!is.includes(one) && !was.includes(is[at]!)));
const clear = comparisons.filter(([old, now]) => isClear(old.models, now.models) && isClear(old.texts, now.texts));
/** The first question and the last one, where the two versions differ. */
const differIn = ([old, now]: Two) => [0, 2].filter((question) => old.models[question] !== now.models[question] || old.texts[question] !== now.texts[question]);
/** So many of the files that were asked this question. */
const first = (many: number, question: number, times: number): readonly number[] => Array.from({ length: many }, (_, i) => question * times + i);

describe('files in the wrong place, in every comparison of three questions', () => {
  it('no file of the other version is passed over, in whichever version it lies', () => {
    const passed = comparisons.flatMap((both) => differIn(both).flatMap((question) => [1, 2].flatMap((many) => {
      const [[old, now], wrong] = [both, first(many, question, 5)];
      return [named(version(old, 5), version(now, 5, old, wrong)), named(version(old, 5, now, wrong), version(now, 5))].some(isNothing) ? [{ old, now, wrong }] : [];
    })));
    expect(passed).toEqual([]);
  });
  it('a clear change stops nothing, and then the files in the wrong place are named and no others', () => {
    expect(clear.length).toBeGreaterThan(200);
    for (const both of clear) {
      const [old, now] = both;
      for (const times of [1, 2, 5]) expect(named(version(old, times), version(now, times))).toEqual(['', '']);
      for (const question of differIn(both)) for (const many of [1, 2]) {
        const wrong = first(many, question, 5);
        expect([named(version(old, 5), version(now, 5, old, wrong)), named(version(old, 5, now, wrong), version(now, 5))]).toEqual([['', wrong.join()], [wrong.join(), '']]);
      }
    }
  });
  it('right files of the other version are hardly ever named beside them', () => {
    const tried = comparisons.filter(([old, now]) => isNothing(named(version(old, 5), version(now, 5)))).flatMap((both) => differIn(both).flatMap((question) => [1, 2].flatMap((many) => {
      const [[old, now], wrong] = [both, first(many, question, 5)];
      return [named(version(old, 5), version(now, 5, old, wrong)).join('|') === `|${wrong.join()}`, named(version(old, 5, now, wrong), version(now, 5)).join('|') === `${wrong.join()}|`];
    })));
    // The rest: a model that moved from one question to another.
    expect(tried.filter((isRight) => !isRight).length / tried.length).toBeLessThan(0.01);
  });
  it('a model that only one version chooses by the question is taken for a mix-up, unless the text is another one for every question', () => {
    const one = (was: string, is: string, text = 'ggg') => named(version({ models: was, texts: 'ggg' }, 5), version({ models: is, texts: text }, 5));
    expect([one('aaa', 'aaB'), one('aaB', 'aaa'), one('aaa', 'aaB', 'lll')]).toEqual([['', '10,11,12,13,14'], ['10,11,12,13,14', ''], ['', '']]);
  });
});

describe('what the guide says of it', () => {
  it('something that is new for every question settles what else was chosen by the question', () => {
    const isNew = (was: string, is: string): boolean => [...was, ...is].every((one) => was.includes(one) !== is.includes(one));
    const settled = comparisons.filter(([old, now]) => isNew(old.models, now.models) || isNew(old.texts, now.texts));
    expect(settled.length).toBeGreaterThan(500);
    expect(settled.filter(([old, now]) => [1, 5].some((times) => !isNothing(named(version(old, times), version(now, times)))))).toEqual([]);
  });
  it('a model that moved from one question to another looks like swapped files', () =>
    expect(isNothing(named(version({ models: 'bba', texts: 'ggg' }, 5), version({ models: 'aaB', texts: 'ggg' }, 5)))).toBe(false));
  it.each([['aaa', 'aaa', 'ggg', 'lll', 0], ['aaB', 'aaC', 'ggg', 'ggg', 0], ['aaa', 'bbb', 'ggg', 'lll', 2]])('all files of one question swapped: models %s and %s, texts %s and %s', (was, is, before, after, notes) => {
    const [old, now] = [{ models: was, texts: before }, { models: is, texts: after }];
    const both = [version(old, 5, now, first(5, 2, 5)), version(now, 5, old, first(5, 2, 5))] as const;
    expect(named(...both)).toEqual(['', '']);
    const { before: inOld, after: inNew } = mixUpsBetween(...both, { before: [], after: [] });
    expect([...inOld, ...inNew]).toHaveLength(notes);
  });
});

describe('files in the wrong place in both versions at once', () => {
  const [old, now] = [{ models: 'aaa', texts: 'ggg' }, { models: 'bbb', texts: 'ggg' }];
  it.each<[string, number, number, number]>([['five of five', 5, 5, 5], ['one run for each question', 1, 1, 1], ['five new ones there, and three old ones here', 5, 5, 3], ['one each', 5, 1, 1], ['two of five', 5, 2, 2]])('a question whose files are swapped is found: %s', (_, times, there, here) =>
    expect(named(version(old, times, now, first(there, 2, times)), version(now, times, old, first(here, 2, times)))).toEqual([first(there, 2, times).join(), first(here, 2, times).join()]));
  it('one file each, of any two questions, is found, unless only the text tells the files of that question apart', () => {
    const passed = clear.flatMap((both) => differIn(both).flatMap((question) => differIn(both).flatMap((other) =>
      isNothing(named(version(both[0], 5, both[1], first(1, question, 5)), version(both[1], 5, both[0], first(1, other, 5)))) ? [{ both, question, other }] : [])));
    expect(passed.length).toBeGreaterThan(0);
    // Then both versions say both texts to one question, as they would if the text changed by itself.
    expect(passed.filter(({ both: [was, is], question, other }) => question !== other || was.models[question] !== is.models[question])).toEqual([]);
  });
  it('a file that looks like most of the others is named for what sets it apart from those with the same question, and not for a date', () => {
    const [was, is] = [{ models: 'aaa', texts: ['l', 'm', 'n'].map((text) => `${text} on 1 May`) }, { models: 'aaB', texts: ['g', 'h', 'n'].map((text) => `${text} on 2 May`) }];
    expect(mixUpsBetween(version(was, 5), version(is, 5, was, [10]), { before: [], after: [] }).after.filter(({ otherVersion }) => otherVersion !== undefined)).toEqual([expect.objectContaining({ at: [10], field: 'llm.model', here: '"a"', others: '"B"' })]);
  });
  it('a file that the first look names is not lost in the second', () =>
    expect(isNothing(named(version({ models: 'aaB', texts: 'ggg' }, 1), version({ models: 'aaa', texts: 'lll' }, 1, { models: 'aaB', texts: 'ggg' }, [0])))).toBe(false));
});
