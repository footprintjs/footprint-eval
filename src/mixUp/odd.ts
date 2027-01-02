import { isWeak, type Files, type Row, type Said } from './fields.js';
import { shown } from './shown.js';
import type { MixUp } from './types.js';
import { usualOf } from './usual.js';

/** A case, and the runs that its result rests on. */
export interface RestsOn {
  readonly id: string;
  readonly runs: readonly { readonly runId?: string }[];
}

interface Differs {
  readonly path: string;
  readonly here: string;
  /** Nothing when the others do not agree. */
  readonly others?: string;
  readonly weak: boolean;
  /** It was compared only with files that were asked the same. */
  readonly sameQuestion: boolean;
}
interface Group {
  readonly first: Differs;
  readonly also: Set<string>;
  readonly members: number[];
  readonly isMarked: boolean;
}

interface Beside {
  /** Nothing when they do not agree. */
  readonly usual: string | undefined;
  readonly rest: ReadonlySet<string>;
}

/** What the files beside one file say: those that were asked the same, when `questions` is given. */
function besidesIn(said: Said, counts: (at: number) => boolean, questions?: readonly string[]): (at: number) => Beside {
  const all: string[] = [];
  const groups = new Map<string, string[]>();
  for (const [at, value] of said.entries()) {
    if (value === undefined || !counts(at)) continue;
    all.push(value);
    if (questions) groups.set(questions[at]!, [...(groups.get(questions[at]!) ?? []), value]);
  }
  const summed = new Map<readonly string[], Beside>();
  return (at) => {
    const some = questions === undefined ? all : groups.get(questions[at]!) ?? [];
    const known = summed.get(some) ?? { usual: usualOf(some), rest: new Set(some) };
    summed.set(some, known);
    return known;
  };
}

interface Compared {
  /** Which fields are compared only with files that were asked the same. */
  readonly byQuestion?: (row: Row) => boolean;
  /** Which files describe the other version, and which do not. The fewer of the two are named. */
  readonly strays?: readonly (boolean | undefined)[];
}

/** Finds the files that say something else than the others of their version. Those that differ in the same way are named together. */
export function oddOnes({ setUps, questions, ids, places }: Files, rows: readonly Row[], cases: readonly RestsOn[], { byQuestion = () => false, strays = [] }: Compared = {}): readonly MixUp[] {
  const [count, all] = [strays.filter(Boolean).length, setUps.length];
  const mostlyOther = count > strays.filter((one) => one === false).length;
  const isMarked = (at: number): boolean => strays[at] === !mostlyOther;
  const fields = rows.map((row) => ({ ...row, weak: isWeak(row), sameQuestion: byQuestion(row), besides: besidesIn(row.said, (at) => !isMarked(at), byQuestion(row) ? questions : undefined) }));
  const groups = new Map<string, Group>();
  for (let at = 0; at < all; at++) {
    const differs = fields.flatMap(({ path, said, besides, weak, sameQuestion }): readonly Differs[] => {
      const here = said[at];
      if (here === undefined) return [];
      const { usual, rest } = besides(at);
      if (here === usual) return [];
      if (usual !== undefined) return [{ path, here, others: usual, weak, sameQuestion }];
      // Without a file to compare it with, nobody knows whether it is different.
      return isMarked(at) && !weak && rest.size > 0 && !rest.has(here) ? [{ path, here, weak, sameQuestion }] : [];
    });
    const telling = differs.filter(({ weak }) => !weak);
    const [first] = telling.length > 0 ? telling : differs;
    if (first === undefined) continue;
    const key = JSON.stringify([isMarked(at), first, (telling.length > 0 ? telling : differs).map(({ path }) => path)]);
    const group = groups.get(key) ?? { first, also: new Set<string>(), members: [], isMarked: isMarked(at) };
    for (const { path } of differs) if (path !== first.path) group.also.add(path);
    group.members.push(at);
    groups.set(key, group);
  }
  return [...groups.values()].map(({ first, also, members, isMarked: marked }) => {
    const [here, others] = first.others === undefined ? [shown(first.here, '')[0], 'different things'] : shown(first.here, first.others);
    const runs = members.map((at) => ids[at]!);
    return {
      at: members.map((at) => places[at]!), runs, of: all, field: first.path, here, others, ...(first.sameQuestion && { sameQuestion: true as const }), also: [...also],
      cases: cases.filter((one) => one.runs.some(({ runId }) => runId !== undefined && runs.includes(runId))).map(({ id }) => id),
      ...(marked && { otherVersion: mostlyOther ? 'the others' as const : 'these' as const }),
    };
  });
}
