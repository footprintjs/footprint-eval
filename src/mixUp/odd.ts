import { shown } from './shown.js';
import type { MixUp, SetUp } from './types.js';
import { saidIn, type Field, type Usual } from './usual.js';

/** What this needs to know of the files of one version: how each agent was built, and which run and which place in the list it has. */
export interface Files {
  readonly setUps: readonly SetUp[];
  readonly ids: readonly string[];
  readonly places: readonly number[];
}
/** A case, and the runs that its result rests on. */
export interface RestsOn {
  readonly id: string;
  readonly runs: readonly { readonly runId?: string }[];
}

/** Two values of one field, in the two versions. */
export interface Apart extends Field {
  readonly value: string;
  readonly other: string;
}

/** Does this file say what the other version says, wherever the two versions differ? What it does not know speaks neither for it nor against it. */
function isOther(setUp: SetUp, apart: readonly Apart[]): boolean {
  const said = apart.flatMap((field) => { const value = saidIn(setUp, field); return value === undefined ? [] : [value === field.other]; });
  return said.length > 0 && said.every(Boolean);
}

/** Finds the files that say something else than most files of their version. Those that differ in the same way are named together. `apart`: where this version differs from another one. */
export function oddOnes({ setUps, ids, places }: Files, usual: Usual, cases: readonly RestsOn[], apart: readonly Apart[] = []): readonly MixUp[] {
  const groups = new Map<string, { readonly differs: readonly { readonly path: string; readonly here: string; readonly others: string }[]; readonly isOther: boolean; readonly members: number[] }>();
  for (const [at, setUp] of setUps.entries()) {
    const differs = usual.fields.flatMap((field) => {
      const here = saidIn(setUp, field);
      return here === undefined || here === field.value ? [] : [{ path: field.path, here, others: field.value }];
    });
    if (differs.length === 0) continue;
    const key = JSON.stringify(differs);
    const group = groups.get(key) ?? { differs, isOther: isOther(setUp, apart), members: [] };
    group.members.push(at);
    groups.set(key, group);
  }
  return [...groups.values()].map(({ differs: [first, ...also], isOther: isOtherVersion, members }) => {
    const [here, others] = shown(first!.here, first!.others);
    const runs = members.map((at) => ids[at]!);
    return {
      at: members.map((at) => places[at]!), runs, of: setUps.length,
      field: first!.path, here, others, also: also.map(({ path }) => path),
      cases: cases.filter((one) => one.runs.some(({ runId }) => runId !== undefined && runs.includes(runId))).map(({ id }) => id),
      ...(isOtherVersion && { isOtherVersion }),
    };
  });
}
