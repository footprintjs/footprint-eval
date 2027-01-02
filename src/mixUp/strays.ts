import { isWeak, known, mayFit } from './fields.js';
import type { Pair } from './pairs.js';
import { majorityOf } from './usual.js';

/** What a version itself says in a field: what most of its files say. When they do not agree, those count that say something else than the other version. So neither the order of the files nor a third kind of them hides anything. */
function ownOf(mine: readonly string[], theirs: readonly string[]): string | undefined {
  const other = majorityOf(theirs);
  return majorityOf(mine) ?? (other === undefined ? undefined : majorityOf(mine.filter((value) => value !== other)));
}

/** What the other version says in a field that tells the two apart. Nothing when it does not. */
function otherIn(pair: Pair): string | undefined {
  const [here, there] = [known(pair.mine.said), known(pair.theirs.said)];
  const [own, other] = [ownOf(here, there), ownOf(there, here)];
  if (other === undefined) return undefined;
  const seen = new Set(there);
  // A text that is found both ways in both versions changes by itself, as with the time of day. A model does not.
  if (own !== other && mayFit(pair) && own !== undefined && seen.has(own) && here.includes(other)) return undefined;
  // When both versions mostly say the same, only something that the other one never says is a sign of two kinds of files.
  return here.some((value) => value !== other && (own !== other || !seen.has(value))) ? other : undefined;
}

/** Which files of a version describe the other one: wherever a field tells the two apart, they say what the other version says. What a file does not know speaks neither for it nor against it. */
export function straysIn(pairs: readonly Pair[], files: number): readonly boolean[] {
  const describes = Array.from({ length: files }, (): boolean | undefined => undefined);
  for (const pair of pairs) {
    const other = isWeak(pair) ? undefined : otherIn(pair);
    if (other === undefined) continue;
    pair.mine.said.forEach((value, i) => {
      const at = pair.mine.at[i]!;
      if (value !== undefined) describes[at] = describes[at] !== false && value === other;
    });
  }
  return describes.map((one) => one === true);
}
