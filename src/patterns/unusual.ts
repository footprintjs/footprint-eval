import type { Taken } from './ways.js';

/** A run that went another way than more than half of the runs with the same question. That does not mean it is wrong. */
export interface Unusual extends Taken {
  /** The way that more than half of them went. */
  readonly usual: string;
  /** How many of them went the usual way. */
  readonly wentUsual: number;
  /** All runs with this question, this one included. */
  readonly of: number;
}

/** How far "usual" reaches. */
export interface Questions {
  readonly asked: number;
  /** Questions that were asked at least twice, and for which more than half of the runs went one way. Only their runs can be unusual. */
  readonly withUsualWay: number;
}

/** Runs that answered the same question, for every question. The question itself is not kept. A run of which nobody knows what was asked before stands alone. */
export function byQuestion<Run extends { readonly question: string; readonly before?: readonly ({ readonly question: string } | undefined)[] }>(runs: readonly Run[]): readonly (readonly Run[])[] {
  const groups = new Map<string, Run[]>();
  for (const [at, run] of runs.entries()) {
    // "And West?" is another question when something else was asked before it.
    const asked = JSON.stringify([run.question, ...(run.before ?? []).map((one) => one?.question ?? at)]);
    groups.set(asked, [...(groups.get(asked) ?? []), run]);
  }
  return [...groups.values()];
}

/** The way more than half of these runs went. One run alone has no usual way. */
function usualOf(taken: readonly Taken[]): { readonly usual: string; readonly wentUsual: number } | undefined {
  const count = (way: string): number => taken.filter((one) => one.way === way).length;
  const usual = taken.length < 2 ? undefined : taken.find(({ way }) => count(way) * 2 > taken.length)?.way;
  return usual === undefined ? undefined : { usual, wentUsual: count(usual) };
}

/** Finds the runs that left the usual way of their question. Each group holds the runs of one question. */
export function leftTheUsual(groups: readonly (readonly Taken[])[]): { readonly questions: Questions; readonly unusual: readonly Unusual[] } {
  const usual = groups.flatMap((taken) => {
    const found = usualOf(taken);
    return found === undefined ? [] : [{ taken, found }];
  });
  const unusual = usual.flatMap(({ taken, found }) => taken.filter(({ way }) => way !== found.usual).map((one) => ({ ...one, ...found, of: taken.length })));
  return { questions: { asked: groups.length, withUsualWay: usual.length }, unusual: unusual.sort((a, b) => (a.run < b.run ? -1 : 1)) };
}
