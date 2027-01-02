import { isWeak, known, type Files, type Row } from './fields.js';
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
}
interface Group {
  readonly first: Differs;
  readonly also: Set<string>;
  readonly members: number[];
  readonly isMarked: boolean;
}

/**
 * Finds the files that say something else than the others of their version. Those that differ in the same way are named together.
 * `strays`: which files describe the other version. They are named, or, when they are more than half, all files that are not among them.
 */
export function oddOnes({ setUps, ids, places }: Files, rows: readonly Row[], cases: readonly RestsOn[], strays: readonly boolean[] = []): readonly MixUp[] {
  const [count, all] = [strays.filter(Boolean).length, setUps.length];
  const mostlyOther = count * 2 > all;
  const isMarked = (at: number): boolean => count > 0 && strays[at] === !mostlyOther;
  const fields = rows.map((row) => {
    const rest = row.said.filter((_, at) => !isMarked(at));
    return { ...row, weak: isWeak(row), usual: usualOf(known(rest)), rest: new Set(rest) };
  });
  const groups = new Map<string, Group>();
  for (let at = 0; at < all; at++) {
    const differs = fields.flatMap(({ path, said, usual, rest, weak }): readonly Differs[] => {
      const here = said[at];
      if (here === undefined || here === usual) return [];
      if (usual !== undefined) return [{ path, here, others: usual, weak }];
      return isMarked(at) && !weak && !rest.has(here) ? [{ path, here, weak }] : [];
    });
    const telling = differs.filter(({ weak }) => !weak);
    const [first] = telling.length > 0 ? telling : differs;
    if (first === undefined) continue;
    const key = JSON.stringify([isMarked(at), telling.length > 0 ? telling : differs]);
    const group = groups.get(key) ?? { first, also: new Set<string>(), members: [], isMarked: isMarked(at) };
    for (const { path } of differs) if (path !== first.path) group.also.add(path);
    group.members.push(at);
    groups.set(key, group);
  }
  return [...groups.values()].map(({ first, also, members, isMarked: marked }) => {
    const [here, others] = first.others === undefined ? [shown(first.here, '')[0], 'different things'] : shown(first.here, first.others);
    const runs = members.map((at) => ids[at]!);
    return {
      at: members.map((at) => places[at]!), runs, of: all, field: first.path, here, others, also: [...also],
      cases: cases.filter((one) => one.runs.some(({ runId }) => runId !== undefined && runs.includes(runId))).map(({ id }) => id),
      ...(marked && { otherVersion: mostlyOther ? 'the others' as const : 'these' as const }),
    };
  });
}
