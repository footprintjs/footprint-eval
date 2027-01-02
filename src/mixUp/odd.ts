import { isWeak, type Files, type Row, type Said } from './fields.js';
import { shown } from './shown.js';
import { markedIn, type Strays } from './strays.js';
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
  readonly strays?: Strays;
}

/** Finds the files that say something else than the others of their version. Those that differ in the same way are named together. */
export function oddOnes({ setUps, questions, ids, places }: Files, rows: readonly Row[], cases: readonly RestsOn[], { byQuestion = () => false, strays = [] }: Compared = {}): readonly MixUp[] {
  const all = setUps.length;
  const { at: marked, mostlyOther } = markedIn(strays);
  const isMarked = (at: number): boolean => marked.has(at);
  const isRight = (at: number): boolean => !isMarked(at);
  const fields = rows.map((row) => ({ ...row, weak: isWeak(row), isSplit: byQuestion(row), inAll: besidesIn(row.said, isRight), inSame: besidesIn(row.said, isRight, questions) }));
  const differsIn = (at: number, always: boolean): readonly Differs[] => fields.flatMap(({ path, said, weak, isSplit, inAll, inSame }): readonly Differs[] => {
    const [here, sameQuestion] = [said[at], always || isSplit];
    if (here === undefined) return [];
    const { usual, rest } = (sameQuestion ? inSame : inAll)(at);
    if (here === usual) return [];
    if (usual !== undefined) return [{ path, here, others: usual, weak, sameQuestion }];
    // Without a file to compare it with, nobody knows whether it is different.
    return isMarked(at) && !weak && rest.size > 0 && !rest.has(here) ? [{ path, here, weak, sameQuestion }] : [];
  });
  const isTelling = ({ weak }: Differs): boolean => !weak;
  const groups = new Map<string, Group>();
  for (let at = 0; at < all; at++) {
    const plain = differsIn(at, false);
    // A file that was found, and looks like most of the others: then only those that were asked the same show what is wrong with it.
    const differs = isMarked(at) && !plain.some(isTelling) ? differsIn(at, true) : plain;
    const telling = differs.filter(isTelling);
    const [first] = telling.length > 0 ? telling : differs;
    if (first === undefined) continue;
    const key = JSON.stringify([isMarked(at), first, (telling.length > 0 ? telling : differs).map(({ path }) => path)]);
    const group = groups.get(key) ?? { first, also: new Set<string>(), members: [], isMarked: isMarked(at) };
    for (const { path } of differs) if (path !== first.path) group.also.add(path);
    group.members.push(at);
    groups.set(key, group);
  }
  return [...groups.values()].map(({ first, also, members, isMarked: isNamed }) => {
    const [here, others] = first.others === undefined ? [shown(first.here, '')[0], 'different things'] : shown(first.here, first.others);
    const runs = members.map((at) => ids[at]!);
    return {
      at: members.map((at) => places[at]!), runs, of: all, field: first.path, here, others, ...(first.sameQuestion && { sameQuestion: true as const }), also: [...also],
      cases: cases.filter((one) => one.runs.some(({ runId }) => runId !== undefined && runs.includes(runId))).map(({ id }) => id),
      ...(isNamed && { otherVersion: mostlyOther ? 'the others' as const : 'these' as const }),
    };
  });
}
