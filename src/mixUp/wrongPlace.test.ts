/** Many made-up comparisons: every kind of change, with and without files in the wrong place. */
import { describe, expect, it } from 'vitest';

import type { Files } from './fields.js';
import { pairsOf } from './pairs.js';
import { markedIn } from './strays.js';
import { inWrongPlace } from './wrongPlace.js';

/** Which model and which text each of the three questions gets. */
interface Built {
  readonly models: string;
  readonly texts: string;
}
const [times, questions] = [5, [0, 1, 2]];
const all = questions.flatMap((question) => Array.from({ length: times }, () => question));
/** Five files for every question. Those in `wrong` are built like `other`. */
const filesOf = (built: Built, other = built, wrong: readonly number[] = []): Files => ({
  setUps: all.map((question, at) => { const { models, texts } = wrong.includes(at) ? other : built; return { 'start': new Map([['llm.model', models[question]!]]), 'first call': new Map([['systemText', texts[question]!]]) }; }),
  questions: all.map(String), ids: all.map((_, at) => String(at)), places: all.map((_, at) => at),
});
/** The files that are named, in the old version and in the new one. */
function named(old: Files, now: Files): readonly [string, string] {
  const { before, after } = inWrongPlace(old, now, pairsOf(old, now));
  return [[...markedIn(before).at].join(), [...markedIn(after).at].join()];
}
/** One letter for each question. The same letter is the same model. */
const models = ['aaa', 'bbb', 'aaB', 'aaC', 'bbB', 'bbC', 'aBC', 'aBD', 'bba'];
const texts = ['ggg', 'lll', 'ghi', 'lmn', 'ghn'];
const comparisons = models.flatMap((was) => models.flatMap((is) => texts.flatMap((before) => texts.map((after) => [{ models: was, texts: before }, { models: is, texts: after }] as const)))).filter(([old, now]) => old.models !== now.models || old.texts !== now.texts);
const chooses = (letters: string): boolean => new Set(letters).size > 1;
/** One or two files, asked the first question or the last one, where the two versions differ. */
const wrongIn = ([old, now]: (typeof comparisons)[number]) => [0, 2].filter((question) => old.models[question] !== now.models[question] || old.texts[question] !== now.texts[question]).flatMap((question) => [1, 2].map((many) => Array.from({ length: many }, (_, i) => question * times + i)));

describe('inWrongPlace, in every comparison of three questions', () => {
  it('no file of the other version is passed over, in whichever version it lies', () => {
    const passed = comparisons.flatMap((both) => wrongIn(both).flatMap((wrong) => {
      const [old, now] = both;
      const found = [named(filesOf(old), filesOf(now, old, wrong)), named(filesOf(old, now, wrong), filesOf(now))];
      return found.some((one) => one.join('') === '') ? [{ old, now, wrong }] : [];
    }));
    expect(passed).toEqual([]);
  });
  it('a clear change stops nothing, and then the files in the wrong place are named and no others', () => {
    /** Both choose by the question or none of them does, and what is new was nowhere before. */
    const isClear = (was: string, is: string): boolean => chooses(was) === chooses(is) && [...was].every((one, at) => one === is[at] || (!is.includes(one) && !was.includes(is[at]!)));
    const clear = comparisons.filter(([old, now]) => isClear(old.models, now.models) && isClear(old.texts, now.texts));
    expect(clear.length).toBeGreaterThan(300);
    for (const both of clear) {
      const [old, now] = both;
      expect(named(filesOf(old), filesOf(now))).toEqual(['', '']);
      for (const wrong of wrongIn(both)) expect([named(filesOf(old), filesOf(now, old, wrong)), named(filesOf(old, now, wrong), filesOf(now))]).toEqual([['', wrong.join()], [wrong.join(), '']]);
    }
  });
  it('right files of the other version are hardly ever named beside them', () => {
    const tried = comparisons.filter(([old, now]) => named(filesOf(old), filesOf(now)).join('') === '').flatMap((both) => wrongIn(both).flatMap((wrong) => {
      const [old, now] = both;
      return [named(filesOf(old), filesOf(now, old, wrong)).join('|') === `|${wrong.join()}`, named(filesOf(old, now, wrong), filesOf(now)).join('|') === `${wrong.join()}|`];
    }));
    // The rest: a model that moved from one question to another.
    expect(tried.filter((isRight) => !isRight).length / tried.length).toBeLessThan(0.01);
  });
  it('a model that only one version chooses by the question is taken for a mix-up, unless the text is another one for every question', () => {
    const one = (was: string, is: string, text = 'ggg') => named(filesOf({ models: was, texts: 'ggg' }), filesOf({ models: is, texts: text }));
    expect([one('aaa', 'aaB'), one('aaB', 'aaa'), one('aaa', 'aaB', 'lll')]).toEqual([['', '10,11,12,13,14'], ['10,11,12,13,14', ''], ['', '']]);
  });
});
