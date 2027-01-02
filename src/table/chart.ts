import { flowChart } from 'footprintjs';

import { runsNeeded } from '../chance/index.js';
import type { Case } from '../expectation/index.js';
import { judgeChart, type Verdicts } from '../judge/index.js';
import type { Read } from '../mixUp/index.js';
import { mixedIn } from './mixUps.js';
import { rowsOf } from './rows.js';
import type { SameSetUps, Table, TableRow, TableVersion } from './types.js';

/** One version by its name, with its files as they were read. */
export interface Column {
  readonly name: string;
  readonly read: Read;
}
interface State {
  names: readonly string[];
  judged: Verdicts[];
  rows: readonly TableRow[];
  mixUps: readonly TableVersion['mixUps'][];
  sameSetUps: readonly SameSetUps[];
  table: Table;
}

/** One version on its own, judged with the same flowchart as everywhere else. */
export const judgeVersion = (cases: readonly Case[], columns: readonly Column[]) => (name: string) =>
  flowChart<{ verdicts: Verdicts }>('Take the runs of this version', () => undefined, 'take', { description: 'The same questions as in every other version' })
    .addSubFlowChartNext('judge', judgeChart({ cases, ...columns.find((one) => one.name === name)!.read }), 'Judge them', { outputMapper: (out) => ({ verdicts: out['verdicts'] }) })
    .addFunction('Hand over the results', (scope) => scope.verdicts, 'hand-over', 'How many runs of every question were right')
    .build();

/** Every version is judged once. Then they are put side by side, and each is compared with one of them. */
export function tableChart(cases: readonly Case[], columns: readonly Column[], against: string) {
  const comparisons = cases.length * (columns.length - 1);
  const judgedOnes = (judged: readonly Verdicts[]) => columns.map(({ name, read }, at) => ({ name, read, cases: judged[at]!.cases }));
  return flowChart<State>('Take the versions', (scope) => { scope.names = columns.map(({ name }) => name); }, 'start', { description: 'The same questions, asked to every version' })
    .addParallelForEach('Judge every version', 'each', { items: (scope) => scope.names as string[], branch: judgeVersion(cases, columns), maxBranches: Math.max(columns.length, 1), into: 'judged', failFast: true, concurrency: 1 }, 'Each on its own, with the same fixed rules')
    .addFunction('Compare them, question by question', (scope) => { scope.rows = rowsOf(judgedOnes(scope.judged), against, comparisons); }, 'compare', 'Every version with the same one. All comparisons share the one time in 20 that luck is allowed')
    .addFunction(
      'Look for mixed up files',
      (scope) => {
        const { mixUps, sameSetUps } = mixedIn(judgedOnes(scope.judged), against);
        Object.assign(scope, { mixUps: columns.map(({ name }) => mixUps.get(name)!), sameSetUps });
      },
      'mix-ups',
      'Files that were built otherwise than the rest of their version, and two versions that were built the same',
    )
    .addFunction(
      'Put the table together',
      (scope) => {
        const versions = scope.judged.map(({ counts, refused, unmatched }, at) => ({ name: scope.names[at]!, right: counts.right, refused, unmatched, mixUps: scope.mixUps[at]! }));
        scope.table = { against, versions, cases: scope.rows, comparisons, runsNeeded: runsNeeded(Math.max(comparisons, 1)), sameSetUps: scope.sameSetUps };
      },
      'table',
      'The questions as rows, the versions as columns',
    )
    .build();
}
