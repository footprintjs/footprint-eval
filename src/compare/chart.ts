import { decide, flowChart, type TypedScope } from 'footprintjs';

import { shape, type Comparison } from '../difference/index.js';
import type { Case } from '../expectation/index.js';
import { judgeChart, type Result, type Verdicts } from '../judge/index.js';
import { whatRepeats, type Pattern } from '../patterns/index.js';
import type { readAll } from '../recording/index.js';
import { cannotTell, changeRules, changes, type Change } from './changeRules.js';
import { pairUp, type Pair } from './pair.js';

export interface CaseChange extends Pair {
  readonly change: Change;
}

export interface Changes {
  readonly before: Verdicts;
  readonly after: Verdicts;
  readonly cases: readonly CaseChange[];
  readonly counts: Readonly<Record<Change, number>>;
  /** Places where the two versions first part ways, for the cases that broke. One place for many cases points to one cause. */
  readonly sharedPlaces: readonly Pattern[];
}

interface State extends Omit<Changes, 'cases' | 'counts' | 'sharedPlaces'> {
  before: Verdicts;
  after: Verdicts;
  pairs: readonly Pair[];
  changed: CaseChange[];
  changes: Changes;
}

interface PairState {
  item: Pair;
  before: Result;
  after: Result;
}

const placeOf = (difference: Comparison): string | undefined =>
  difference.found === 'yes' ? (difference.field === undefined ? `${difference.event}: another step` : `${difference.event} ${shape(difference.field)}`) : undefined;

/** What happened to one case, as a flowchart, so the record says which rule decided. */
const changeOf = () => {
  const chart = flowChart<PairState>('Put the two results side by side', (scope) => {
    scope.before = scope.item.before;
    scope.after = scope.item.after;
  }, 'pair').addDeciderFunction('What changed?', (scope) => decide(scope, [...changeRules], cannotTell), 'change');
  for (const change of changes) chart.addFunctionBranch(change, change, (scope: TypedScope<PairState>): CaseChange => ({ ...(scope.item as Pair), change }));
  return chart.end().build();
};

type Read = ReturnType<typeof readAll>;

/** Two whole evaluations inside one flowchart, then case by case what changed and where it started. */
export function compareChart(cases: readonly Case[], before: Read, after: Read) {
  return flowChart<State>('Take both versions', () => undefined, 'start')
    .addSubFlowChartNext('before', judgeChart({ cases, ...before }), 'Judge the old version', { outputMapper: (out) => ({ before: out['verdicts'] }) })
    .addSubFlowChartNext('after', judgeChart({ cases, ...after }), 'Judge the new version', { outputMapper: (out) => ({ after: out['verdicts'] }) })
    .addFunction(
      'Find where they part ways',
      (scope) => {
        const [old, now] = [scope.before.cases, scope.after.cases];
        scope.pairs = old.map((one, i) => pairUp(one, now[i]!, { before: before.runs, after: after.runs }));
      },
      'part-ways',
    )
    .addParallelForEach('What changed in each case?', 'each', { items: (scope) => scope.pairs as Pair[], branch: changeOf, maxBranches: cases.length, into: 'changed', failFast: true })
    .addFunction(
      'Look for what repeats',
      (scope) => {
        const all = scope.changed;
        const broke = all.filter(({ change }) => change === 'broke');
        const places = broke.flatMap(({ id, difference }) => {
          const what = placeOf(difference);
          return what === undefined ? [] : [{ what, where: id }];
        });
        scope.changes = {
          before: scope.before,
          after: scope.after,
          cases: all,
          counts: Object.fromEntries(changes.map((change) => [change, all.filter((one) => one.change === change).length])) as Record<Change, number>,
          sharedPlaces: whatRepeats(places),
        };
      },
      'repeats',
    )
    .build();
}
