import { isWeak, known, mayFit } from './fields.js';
import type { Pair } from './pairs.js';
import { majorityOf } from './usual.js';

/** What a version itself says in a field: what most of its files say. When they do not agree, those count that say something else than the other version. So neither the order of the files nor a third kind of them hides anything. */
function ownOf(mine: readonly string[], theirs: readonly string[]): string | undefined {
  const other = majorityOf(theirs);
  return majorityOf(mine) ?? (other === undefined ? undefined : majorityOf(mine.filter((value) => value !== other)));
}

/** What the other version says in a field that tells the two apart, and everything that it ever says there. Nothing when it does not. */
function otherIn(pair: Pair): { readonly other: string; readonly seen: ReadonlySet<string> } | undefined {
  const [here, there] = [known(pair.mine.said), known(pair.theirs.said)];
  const [own, other] = [ownOf(here, there), ownOf(there, here)];
  if (other === undefined) return undefined;
  const seen = new Set(there);
  // A text that is found both ways changes by itself, as with the time of day. A model does not.
  if (own !== other && mayFit(pair) && own !== undefined && seen.has(own)) return undefined;
  // When both versions mostly say the same, only something that the other one never says is a sign of two kinds of files.
  return here.some((value) => value !== other && (own !== other || !seen.has(value))) ? { other, seen } : undefined;
}

/** For every file of a version, whether it describes the other one: wherever a field tells the two apart, it says what the other version says. Nothing for a file of which no field tells it. */
export function straysIn(pairs: readonly Pair[], files: number): readonly (boolean | undefined)[] {
  const describes = Array.from({ length: files }, (): boolean | undefined => undefined);
  for (const pair of pairs) {
    const told = isWeak(pair) ? undefined : otherIn(pair);
    if (told === undefined) continue;
    pair.mine.said.forEach((value, i) => {
      // A text that the other version says now and then speaks neither for it nor against it.
      if (value === undefined || (value !== told.other && mayFit(pair) && told.seen.has(value))) return;
      const at = pair.mine.at[i]!;
      describes[at] = describes[at] !== false && value === told.other;
    });
  }
  return describes;
}
