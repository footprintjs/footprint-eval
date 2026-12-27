import { decide, flowChart, type TypedScope } from 'footprintjs';

import { mayBeChance } from '../chance/index.js';
import type { Case } from '../expectation/index.js';
import { judgeChart, type Verdicts } from '../judge/index.js';
import type { readAll } from '../recording/index.js';
import { whatRepeats, type Pattern } from '../repeats/index.js';
import type { Strategy } from '../strategy/index.js';
import { cannotTell, changeRules, changes, sentenceFor, type Change, type ChangeFacts } from './changeRules.js';
import { pairUp, type Pair } from './pair.js';
import { shareNow, wasJudged } from './tally.js';

export interface CaseChange extends Pair {
  readonly change: Change;
  /** For a case that broke or was fixed: luck alone makes such a difference more than once in 20 times. Absent when nothing changed. */
  readonly mayBeChance?: boolean;
}

export interface Changes {
  readonly before: Verdicts;
  readonly after: Verdicts;
  readonly cases: readonly CaseChange[];
  /** `broke` and `fixed` include the cases that may be chance. */
  readonly counts: Readonly<Record<Change, number>>;
  /** Places where the two versions first part ways, for the cases that broke. One place for many cases points to one cause. The answer, and what follows from it, is never one. */
  readonly sharedPlaces: readonly Pattern[];
}

interface State extends Omit<Changes, 'cases' | 'counts' | 'sharedPlaces'> {
  before: Verdicts;
  after: Verdicts;
  pairs: readonly Pair[];
  changed: CaseChange[];
  changes: Changes;
}

interface PairState extends ChangeFacts {
  item: Pair;
  tested: boolean;
  share: ChangeFacts['share'];
  allRight: boolean;
  wasWrong: boolean;
}

/** What happened to one case, as a flowchart, so the record says which rule decided. */
export const changeOf = () => {
  const chart = flowChart<PairState>('Put the two results side by side', (scope) => {
    const { before, after, runs } = scope.item;
    scope.tested = wasJudged(runs.before) && wasJudged(runs.after);
    scope.share = shareNow(runs.before, runs.after);
    scope.allRight = before === 'right' && after === 'right';
    scope.wasWrong = runs.before.wrong > 0;
  }, 'pair', { description: 'How often each version was right about this question' })
    .addDeciderFunction('What changed?', (scope) => decide(scope, [...changeRules], cannotTell), 'change', 'Take the first rule that fits');
  for (const change of changes) {
    chart.addFunctionBranch(change, change, (scope: TypedScope<PairState>): CaseChange => {
      const pair = scope.item as Pair;
      return { ...pair, change, ...((change === 'broke' || change === 'fixed') && { mayBeChance: mayBeChance(pair.runs.before, pair.runs.after) }) };
    }, `The case ${sentenceFor[change]}`);
  }
  return chart.end().build();
};

type Read = ReturnType<typeof readAll>;

/** Two whole evaluations inside one flowchart, then case by case what changed and where it started. */
export function compareChart(cases: readonly Case[], before: Read, after: Read, strategies: readonly Strategy[] = [], atOnce = 1) {
  return flowChart<State>('Take the runs of both versions', () => undefined, 'start', { description: 'The same questions, asked to the old agent and to the new one' })
    .addSubFlowChartNext('before', judgeChart({ cases, ...before, strategies, atOnce }), 'Judge the old version', { outputMapper: (out) => ({ before: out['verdicts'] }) })
    .addSubFlowChartNext('after', judgeChart({ cases, ...after, strategies, atOnce }), 'Judge the new version', { outputMapper: (out) => ({ after: out['verdicts'] }) })
    .addFunction(
      'Find where the versions part ways',
      (scope) => {
        const [old, now] = [scope.before.cases, scope.after.cases];
        scope.pairs = old.map((one, i) => pairUp(one, now[i]!, { before: before.runs, after: after.runs }));
      },
      'part-ways',
      'For every case, the first step at which the two really differ. What also differs between old runs is noise',
    )
    .addParallelForEach('What changed in each case?', 'each', { items: (scope) => scope.pairs as Pair[], branch: changeOf, maxBranches: cases.length, into: 'changed', failFast: true }, 'Each case on its own, and whether luck alone could explain it')
    .addFunction(
      'Find places that broken cases share',
      (scope) => {
        const all = scope.changed;
        const broke = all.filter(({ change }) => change === 'broke');
        const places = broke.flatMap(({ id, difference }) => (difference.found === 'yes' && !difference.afterTheModel ? [{ what: difference.place, where: id }] : []));
        scope.changes = {
          before: scope.before,
          after: scope.after,
          cases: all,
          counts: Object.fromEntries(changes.map((change) => [change, all.filter((one) => one.change === change).length])) as Record<Change, number>,
          sharedPlaces: whatRepeats(places),
        };
      },
      'repeats',
      'One place for several broken cases points to one cause',
    )
    .build();
}
