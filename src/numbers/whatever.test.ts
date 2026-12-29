import { expect, it } from 'vitest';

import { numberChanges, type Numbers, type RunNumbers } from './index.js';

/**
 * Nobody knows what a run without an answer would have taken, only that it is at least what it had taken by then.
 * So whatever the truth is, no clear word may be turned round by it, and none may stand beside averages that say the same while the runs had taken the opposite. The truth can still make a clear word less clear.
 * And whatever is said, clear or not, stands beside averages that no known run contradicts, or names how many questions are left out, also when only one version was asked them.
 */
let seed = 11;
const random = (below: number): number => { seed = (seed * 48271) % 2147483647; return seed % below; };
interface One { readonly question: string; readonly kind: 'known' | 'broke off' | 'missing'; readonly truth: number; readonly byThen: number }

const version = (runs: readonly One[]): Numbers => ({ notKnown: [], runs: runs.map(({ question, kind, truth, byThen }, at): RunNumbers => ({ runId: String(at), question, steps: [], notKnown: [], ...(kind === 'known' ? { tokens: truth } : kind === 'broke off' ? { atLeast: { tokens: byThen } } : {}) })) });
const changeOf = (before: readonly One[], after: readonly One[]) => numberChanges(version(before), version(after)).find(({ what }) => what === 'tokens')!;
const wordOn = (before: readonly One[], after: readonly One[]) => { const { change, mayBeChance } = changeOf(before, after); return mayBeChance === true || change === 'same' ? 'no word' : change; };
const mean = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;
/** What a run had taken by then, counted here once more: first for each question, then for all. */
const byThenOf = (runs: readonly One[]): number => mean([...new Set(runs.map(({ question }) => question))].map((one) => mean(runs.flatMap(({ question, kind, truth, byThen }) => (question === one ? [kind === 'known' ? truth : byThen] : [])))));
const answeredBy = (runs: readonly One[]): number => new Set(runs.flatMap(({ question, kind }) => (kind === 'known' ? [question] : []))).size;

it('no clear word is turned round, or stands beside averages that hide the opposite', () => {
  const words: Record<string, number> = {};
  const [wrong, seen]: [string[], Record<string, number>] = [[], { circles: 0, 'left out': 0, 'never asked': 0, 'never answered': 0, 'the averages say the opposite': 0 }];
  for (let at = 0; at < 1500; at++) {
    const [questions, rounds, factor, unfinished, lacking, circles] = [1 + random(12), 1 + random(5), [1, 2, 3][random(3)]!, [0, 1, 3, 7][random(4)]!, random(12) === 0, random(2) === 0];
    // A run that goes in circles would take 40 times as long, and is stopped somewhere on the way. Others break off anywhere.
    const all = (times: number): readonly One[] => Array.from({ length: questions * rounds }, (_, run) => {
      const [kind, usual] = [random(20) < unfinished ? 'broke off' as const : lacking && random(10) === 0 ? 'missing' as const : 'known' as const, times * (100 + 50 * (run % questions) + random(30))];
      const truth = kind === 'broke off' && circles && random(2) === 0 ? 40 * usual : usual;
      return { question: `q${String(run % questions)}`, kind, truth, byThen: Math.floor((truth * random(101)) / 100) };
    });
    const pair = random(2) === 0 ? [all(1), all(factor)] as const : [all(factor), all(1)] as const;
    // Now and then only one version was asked the first question.
    const alone = questions > 1 && random(6) === 0 ? random(2) : undefined;
    const [before, after] = [0, 1].map((side) => (alone === side ? pair[side]!.filter(({ question }) => question !== 'q0') : pair[side as 0 | 1])) as [readonly One[], readonly One[]];
    const inBoth = (runs: readonly One[]): readonly One[] => (alone === undefined ? runs : runs.filter(({ question }) => question !== 'q0'));
    // Now and then a version breaks off whenever it is asked the first question, or any question.
    const lost = random(8);
    if (lost < 2) [before, after][random(2)]!.forEach((one, run, some) => { if (lost === 0 || one.question === 'q0') (some as One[])[run] = { ...one, kind: 'broke off' }; });
    const [word, { before: old = 0, after: now = 0, leftOut }] = [wordOn(before, after), changeOf(before, after)];
    words[word] = (words[word] ?? 0) + 1;
    if ([...inBoth(before), ...inBoth(after)].some(({ kind }) => kind === 'missing')) {
      if (word !== 'not known') wrong.push('a word although a number is missing');
      continue;
    }
    if (leftOut !== undefined) seen[alone === undefined ? 'left out' : 'never asked']!++;
    // An average never says less than what is known to have been taken.
    if (word !== 'not known' && leftOut === undefined && (old < byThenOf(before) - 1e-6 || now < byThenOf(after) - 1e-6)) wrong.push('an average below what the runs had taken');
    // Nobody knows what is usual for a version that never answered.
    if (Math.min(answeredBy(inBoth(before)), answeredBy(inBoth(after))) === 0) {
      seen['never answered']!++;
      if (word === 'no word') wrong.push('something unclear about a version that never answered');
    }
    if (word !== 'more' && word !== 'less') continue;
    if (circles) seen['circles']!++;
    if ((word === 'more') === now > old) {
      if ((word === 'more') !== byThenOf(inBoth(after)) > byThenOf(inBoth(before))) wrong.push(`${word}, and nothing says that all runs had taken the opposite`);
    } else seen['the averages say the opposite']!++;
    // First everything against the word, then the truth, and then anything that is not below what is known.
    const filled = (runs: readonly One[], took: (one: One) => number): readonly One[] => runs.map((one) => (one.kind === 'broke off' ? { ...one, kind: 'known', truth: took(one) } : one));
    const [low, high] = [({ byThen }: One) => byThen, () => 1e9];
    if (wordOn(filled(before, word === 'more' ? high : low), filled(after, word === 'more' ? low : high)) !== word) wrong.push(`${word} is gone when all others went against it`);
    for (const took of [({ truth }: One) => truth, ({ byThen }: One) => byThen + random(9000)]) {
      const then = wordOn(filled(before, took), filled(after, took));
      if (then !== word && then !== 'no word') wrong.push(`${word} became ${then}`);
    }
  }
  expect(wrong).toEqual([]);
  expect(Object.keys(words).sort()).toEqual(['less', 'more', 'no word', 'not known']);
  expect(Math.min(...Object.values(words), seen['circles']!, seen['left out']!, seen['never asked']!, seen['never answered']!)).toBeGreaterThan(50);
  expect(seen['the averages say the opposite']).toBeGreaterThan(5);
}, 60_000);
