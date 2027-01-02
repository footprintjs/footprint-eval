import type { Files } from './fields.js';
import { pairsOf, turned, type Pairs } from './pairs.js';
import { markedIn, straysIn, type Strays } from './strays.js';

/** The same files without some of them. */
function without({ setUps, questions, ids, places }: Files, some: ReadonlySet<number>): Files {
  const rest = <T>(all: readonly T[]): readonly T[] => all.filter((_, at) => !some.has(at));
  return { setUps: rest(setUps), questions: rest(questions), ids: rest(ids), places: rest(places) };
}

/** For each version, which files describe the other one. */
export interface Look {
  readonly before: Strays;
  readonly after: Strays;
}

/**
 * Looks for files in the wrong place in both versions. `both`: what `pairsOf` gives for these two.
 * One such file can make right files of the other version look wrong. So when both versions hold some, the fewer are put aside, and the other version is looked at again.
 * That second look comes first here. The plain one comes last, for when nothing can be named after the second.
 */
export function looksAt(were: Files, are: Files, both: Pairs): readonly Look[] {
  const [before, after] = [straysIn(both, were.setUps.length), straysIn(turned(both), are.setUps.length)];
  const [old, now] = [markedIn(before).at, markedIn(after).at];
  if (old.size === 0 || now.size === 0) return [{ before, after }];
  const second = old.size <= now.size
    ? { before, after: straysIn(turned(pairsOf(without(were, old), are)), are.setUps.length) }
    : { before: straysIn(pairsOf(were, without(are, now)), were.setUps.length), after };
  return [second, { before, after }];
}
