import { isWeak, known, mayFit } from './fields.js';
import type { Pair, Pairs } from './pairs.js';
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

/** For every file of a version, whether it describes the other one. Nothing for a file of which nobody can tell. */
export type Strays = readonly (boolean | undefined)[];

/** The files to be named: those that describe the other version, or those that do not when they are fewer. Then `mostlyOther` is set. */
export function markedIn(strays: Strays): { readonly at: ReadonlySet<number>; readonly mostlyOther: boolean } {
  const mostlyOther = strays.filter(Boolean).length > strays.filter((one) => one === false).length;
  return { at: new Set(strays.flatMap((one, at) => (one === !mostlyOther ? [at] : []))), mostlyOther };
}

function byField(pairs: readonly Pair[]): ReadonlyMap<string, readonly Pair[]> {
  const fields = new Map<string, Pair[]>();
  for (const pair of pairs) {
    const key = `${pair.part} ${pair.path}`;
    const some = fields.get(key);
    if (some === undefined) fields.set(key, [pair]);
    else some.push(pair);
  }
  return fields;
}

/** For every file, whether it says what the other version says in this field. Nothing for a file that no pair tells apart. */
function tellsIn(pairs: readonly Pair[]): ReadonlyMap<number, boolean> {
  const tells = new Map<number, boolean>();
  for (const pair of pairs) {
    const told = isWeak(pair) ? undefined : otherIn(pair);
    if (told === undefined) continue;
    pair.mine.said.forEach((value, i) => {
      // A text that the other version says now and then speaks neither for it nor against it.
      if (value === undefined || (value !== told.other && mayFit(pair) && told.seen.has(value))) return;
      tells.set(pair.mine.at[i]!, value === told.other);
    });
  }
  return tells;
}

/** The same for a field that was compared in all files, when it stands question by question too. What one of the two ways finds, the other does not take back: when all files of a question are swapped, they look right beside each other. */
function tellsAgain(tells: ReadonlyMap<number, boolean>, pairs: readonly Pair[]): ReadonlyMap<number, boolean> {
  const [both, again] = [new Map(tells), tellsIn(pairs)];
  for (const { mine, theirs } of pairs) for (const [i, at] of mine.at.entries()) {
    if (again.has(at)) both.set(at, again.get(at)! || both.get(at) === true);
    // What the other version says to this very question is no sign against it.
    else if (both.get(at) === false && theirs.said.includes(mine.said[i])) both.delete(at);
  }
  return both;
}

/** For every file of a version, whether it describes the other one: wherever a field tells the two apart, it says what the other version says. Nothing for a file of which no field tells it. */
export function straysIn({ pairs, again }: Pick<Pairs, 'pairs' | 'again'>, files: number): Strays {
  const describes = Array.from({ length: files }, (): boolean | undefined => undefined);
  const [fields, further] = [byField(pairs), byField(again)];
  for (const [field, some] of fields) {
    const tells = tellsIn(some);
    for (const [at, one] of further.has(field) ? tellsAgain(tells, further.get(field)!) : tells) describes[at] = describes[at] !== false && one;
  }
  return describes;
}
