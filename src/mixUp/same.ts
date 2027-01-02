import { isWeak, known, type Files, type Pair } from './fields.js';
import { isHidden, type SameSetUp } from './types.js';
import { majorityOf } from './usual.js';

/**
 * Do both versions describe one and the same set-up? Only when no file of either says anything else.
 * `settled`: in how many other fields the two agree already, question by question.
 * A field that changes from file to file in both versions, or is hidden, is not known. One that stands still in one version and changes in the other is a difference.
 */
export function sameSetUpIn(pairs: readonly Pair[], settled: number, versions: readonly Files[]): SameSetUp | undefined {
  const both = pairs.map((pair) => ({ pair, mine: known(pair.mine), theirs: known(pair.theirs) })).filter(({ mine, theirs }) => mine.length > 0 && theirs.length > 0);
  const open = new Set(versions.flatMap(({ setUps }) => setUps.flatMap((setUp) => Object.values(setUp).flatMap((fields) => [...fields].filter(([, value]) => isHidden(value)).map(([path]) => path)))));
  for (const { pair, mine, theirs } of both) {
    if (new Set([...mine, ...theirs]).size === 1) continue;
    if (!isWeak(pair) && (majorityOf(mine) !== undefined || majorityOf(theirs) !== undefined)) return undefined;
    open.add(pair.path);
  }
  return both.length + settled === 0 ? undefined : { notCompared: [...open] };
}
