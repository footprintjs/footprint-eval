import { isWeak, known, type Pair, type Said } from './fields.js';
import { majorityOf } from './usual.js';

/** What a version itself says in a field: what most of its files say. When they do not agree, those count that say something else than the other version. So neither the order of the files nor a third kind of them hides anything. */
function ownOf(mine: readonly string[], theirs: readonly string[]): string | undefined {
  const other = majorityOf(theirs);
  return majorityOf(mine) ?? (other === undefined ? undefined : majorityOf(mine.filter((value) => value !== other)));
}

/** What the other version says in a field that tells the two apart. Nothing when it does not. */
function otherIn({ mine, theirs }: Pair): string | undefined {
  const [here, there] = [known(mine), known(theirs)];
  const [own, other] = [ownOf(here, there), ownOf(there, here)];
  if (other === undefined) return undefined;
  // When both versions mostly say the same, only something that the other one never says is a sign of two kinds of files. What varies in both varies by itself.
  const seen = new Set(there);
  return here.some((value) => value !== other && (own !== other || !seen.has(value))) ? other : undefined;
}

/** Which files of a version describe the other one: wherever a field tells the two apart, they say what the other version says. What a file does not know speaks neither for it nor against it. */
export function straysIn(pairs: readonly Pair[], files: number): readonly boolean[] {
  const telling = pairs.flatMap((pair): readonly { readonly said: Said; readonly other: string }[] => {
    const other = isWeak(pair) ? undefined : otherIn(pair);
    return other === undefined ? [] : [{ said: pair.mine, other }];
  });
  return Array.from({ length: files }, (_, at) => {
    const spoken = telling.filter(({ said }) => said[at] !== undefined);
    return spoken.length > 0 && spoken.every(({ said, other }) => said[at] === other);
  });
}
