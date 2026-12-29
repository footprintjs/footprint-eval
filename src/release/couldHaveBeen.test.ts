import { expect, it } from 'vitest';

import type { CaseResult } from '../judge/index.js';
import { objectionsTo } from './objections.js';

/**
 * A yes has to hold whatever the old runs were that nobody could judge.
 * The check is its own judge here, so this cannot see a mistake in how a version is judged of which everything is known. The examples in the other files do that.
 * So every yes is asked again, with each of those runs replaced by everything it could have been. One no among these, and the yes hid that the old version may have been better.
 */
type Kind = readonly [because: string, result: string, verdict: string, more?: { readonly stoppedEarly?: true; readonly failed?: true; readonly answer?: string }];
const [stopped, broke, noWords] = [{ stoppedEarly: true }, { failed: true }, { answer: ' ' }] as const;
const verdicts = ['good', 'bad', 'cannot tell'] as const;
const ways = { known: [['earned', 'right'], ['does-not-fit', 'wrong']], open: [['answer-unknown', 'not tested']] } as const;
/** What can be known about a run of the old version, and of the new one. */
const kindsOf = (about: keyof typeof ways) => {
  const whole = ways[about].flatMap(([because, result]) => verdicts.map((verdict): Kind => [because, result, verdict]));
  const others: readonly Kind[] = [['failed', 'wrong', 'cannot tell'], about === 'known' ? ['does-not-fit', 'wrong', 'cannot tell', noWords] : ['said-nothing', 'not tested', 'cannot tell', noWords]];
  const notJudged: readonly Kind[] = [['cut-off', 'not tested', 'cannot tell'], ['no-answer', 'not tested', 'bad'], ...(['good', 'cannot tell'] as const).map((verdict): Kind => [about === 'known' ? 'stopped-early' : 'answer-unknown', 'not tested', verdict, stopped]), ...ways[about].map(([because, result]): Kind => [because, result, 'cannot tell', broke])];
  return { whole, now: [...whole, ...others], old: [...whole, ...others, ...notJudged] };
};
/** Everything that this old run could have been. */
const couldBe = (kind: Kind, whole: readonly Kind[]): readonly Kind[] => (kind[3] === broke ? verdicts.map((verdict): Kind => [kind[0], kind[1], verdict]) : kind[3] === stopped || ['cut-off', 'no-answer'].includes(kind[0]) ? whole : [kind]);
/** Every choice of so many, whatever their order. */
const choices = <T>(some: readonly T[], many: number): readonly (readonly T[])[] => (many === 0 ? [[]] : some.flatMap((one, at) => choices(some.slice(at), many - 1).map((rest) => [one, ...rest])));
/** One out of each. */
const oneOfEach = <T>(lists: readonly (readonly T[])[]): readonly (readonly T[])[] => lists.reduce<readonly (readonly T[])[]>((found, list) => found.flatMap((before) => list.map((one) => [...before, one])), [[]]);

const version = (kinds: readonly Kind[], about: keyof typeof ways): object => {
  const one = (id: string, some: readonly Kind[]) => ({ id, runs: some.map(([because, result, verdict, { failed, ...more } = {}], at) => ({ caseId: id, runId: `${id}${String(at)}`, because, result, answer: 'words', ...more, cells: [{ column: 'c', verdict, why: '', ...(failed && { failed }) }] })) }) as unknown as CaseResult;
  return { cases: [one('a', kinds), one('b', [[...ways[about][0], 'good']])], columns: [{ name: 'c', failed: kinds.filter(([, , , more]) => more === broke).length }], refused: [], unmatched: [] };
};
const isYes = (old: readonly Kind[], now: readonly Kind[], about: keyof typeof ways): boolean => Object.values(objectionsTo({ before: version(old, about), after: version(now, about) } as never, { columns: ['c'] })).every((some) => some.length === 0);

it.each(['known', 'open'] as const)('no yes hides that the old version may have been better (%s)', (about) => {
  const { whole, now: settled, old: all } = kindsOf(about);
  // With four of each it is as true, and takes half a minute.
  const sizes = about === 'open' ? [1, 2, 3, 4] : [1, 2, 3];
  const [olds, nows] = [all, settled].map((some) => sizes.flatMap((many) => choices<Kind>(some, many)));
  let yes = 0;
  const hidden: string[] = [];
  const seen = new Map<string, boolean>();
  const asked = (old: readonly Kind[], now: readonly Kind[], key: string): boolean => { if (!seen.has(key)) seen.set(key, isYes(old, now, about)); return seen.get(key)!; };
  const nameOf = (kinds: readonly Kind[]): string => kinds.map((kind) => String(all.indexOf(kind) >= 0 ? all.indexOf(kind) : `${kind[0]} ${kind[2]}`)).sort().join();
  for (const now of nows!) for (const old of olds!) {
    if (!isYes(old, now, about)) continue;
    yes++;
    const worse = oneOfEach(old.map((kind) => couldBe(kind, whole))).find((world) => !asked(world, now, `${nameOf(world)} > ${nameOf(now)}`));
    if (worse !== undefined) hidden.push(`${JSON.stringify(old)} -> ${JSON.stringify(now)}, if it was ${JSON.stringify(worse)}`);
  }
  expect(hidden.slice(0, 3)).toEqual([]);
  expect(yes).toBeGreaterThan(100);
});
