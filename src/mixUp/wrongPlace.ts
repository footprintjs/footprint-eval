import type { Files } from './fields.js';
import { pairsOf, turned, type Pairs } from './pairs.js';
import { markedIn, straysIn, type Strays } from './strays.js';

/** The same files without some of them. */
function without({ setUps, questions, ids, places }: Files, some: ReadonlySet<number>): Files {
  const rest = <T>(all: readonly T[]): readonly T[] => all.filter((_, at) => !some.has(at));
  return { setUps: rest(setUps), questions: rest(questions), ids: rest(ids), places: rest(places) };
}

/**
 * Which files of each version describe the other one. `both`: what `pairsOf` gives for these two.
 * One file in the wrong place can make right files of the other version look wrong. So when both versions hold such files, the fewer are put aside, and the other version is looked at again.
 */
export function inWrongPlace(were: Files, are: Files, both: Pairs): { readonly before: Strays; readonly after: Strays } {
  const [before, after] = [straysIn(both, were.setUps.length), straysIn(turned(both), are.setUps.length)];
  const [old, now] = [markedIn(before).at, markedIn(after).at];
  if (old.size === 0 || now.size === 0) return { before, after };
  return old.size <= now.size
    ? { before, after: straysIn(turned(pairsOf(without(were, old), are)), are.setUps.length) }
    : { before: straysIn(pairsOf(were, without(are, now)), were.setUps.length), after };
}
