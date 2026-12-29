import { expect, it } from 'vitest';

import { numberChanges, type Numbers, type RunNumbers } from './index.js';

/** A clear word has to stay the same whatever the runs without an answer took, and there is none while a run with an answer lacks the number. */
let seed = 11;
const random = (below: number): number => { seed = (seed * 48271) % 2147483647; return seed % below; };
type Kind = 'known' | 'left out' | 'missing';
interface One { readonly question: string; readonly kind: Kind; readonly tokens: number }

const version = (runs: readonly One[]): Numbers => ({ notKnown: [], runs: runs.map(({ question, kind, tokens }, at): RunNumbers => ({ runId: String(at), question, steps: [], notKnown: [], ...(kind === 'known' ? { tokens } : kind === 'left out' ? { leftOut: true } : {}) })) });
const wordOn = (before: readonly One[], after: readonly One[]) => { const { change, mayBeChance } = numberChanges(version(before), version(after)).find(({ what }) => what === 'tokens')!; return mayBeChance === true || change === 'same' ? 'no word' : change; };

it('no clear word can be turned by what nobody knows', () => {
  const words: Record<string, number> = {};
  const turned: string[] = [];
  for (let at = 0; at < 1500; at++) {
    const [questions, rounds, factor, unfinished, lacking] = [1 + random(12), 1 + random(5), [1, 2, 3][random(3)]!, random(4), random(12) === 0];
    const all = (times: number): readonly One[] => Array.from({ length: questions * rounds }, (_, run) => ({ question: `q${String(run % questions)}`, tokens: times * (100 + 50 * (run % questions) + random(30)), kind: random(10) < unfinished ? 'left out' : lacking && random(10) === 0 ? 'missing' : 'known' }));
    const [before, after] = random(2) === 0 ? [all(1), all(factor)] : [all(factor), all(1)];
    const word = wordOn(before, after);
    words[word] = (words[word] ?? 0) + 1;
    if ([...before, ...after].some(({ kind }) => kind === 'missing') && word !== 'not known') turned.push('a word although a number is missing');
    if (word !== 'more' && word !== 'less') continue;
    // First everything against the word, and then anything.
    const filled = (runs: readonly One[], took: () => number): readonly One[] => runs.map((one) => (one.kind === 'left out' ? { ...one, kind: 'known', tokens: took() } : one));
    const [low, high] = [() => 0, () => 1e9];
    if (wordOn(filled(before, word === 'more' ? high : low), filled(after, word === 'more' ? low : high)) !== word) turned.push(`${word} is gone when all others went against it`);
    const any = wordOn(filled(before, () => random(3000)), filled(after, () => random(3000)));
    if (any !== word && any !== 'no word') turned.push(`${word} became ${any}`);
  }
  expect(turned).toEqual([]);
  expect(Object.keys(words).sort()).toEqual(['less', 'more', 'no word', 'not known']);
  expect(Math.min(...Object.values(words))).toBeGreaterThan(50);
});
