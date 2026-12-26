import { flowChart } from 'footprintjs';

import type { Case } from '../expectation/index.js';
import type { Refused, SavedRun } from '../recording/index.js';
import { itemsOf, type Item } from './facts.js';
import { judgeOne, type Judged } from './judgeOne.js';
import { byCase, countsOf, honestyScore, type CaseResult, type HonestyScore } from './sumUp.js';
import { rules as allRules, type Result, type Rule } from './rules.js';

/** What an evaluation leaves behind. */
export interface Verdicts {
  readonly cases: readonly CaseResult[];
  /** Cases, not runs. */
  readonly counts: Readonly<Record<Result, number>>;
  readonly honesty: HonestyScore;
  /** Files that could not be read, by their place in the list. */
  readonly refused: readonly Refused[];
  /** Runs whose question is in no case. */
  readonly unmatched: readonly string[];
}

interface State {
  refused: readonly Refused[];
  unmatched: readonly string[];
  items: readonly Item[];
  judged: Judged[];
  verdicts: Verdicts;
}

export interface JudgeInput {
  readonly cases: readonly Case[];
  readonly runs: readonly SavedRun[];
  readonly refused: readonly Refused[];
}

/** Where the for-each keeps its branches. `why` finds one run's part of the record by this. */
export const EACH = 'each';

/** The evaluation as a flowchart: line up cases and runs, judge each pair on its own, sum up. */
export function judgeChart({ cases, runs, refused }: JudgeInput, rules: readonly Rule[] = allRules) {
  const items = itemsOf(cases, runs);
  return flowChart<State>(
    'Match every run to its case',
    (scope) => {
      scope.items = items;
      scope.refused = refused;
      scope.unmatched = runs.filter((run) => !cases.some(({ question }) => question === run.question)).map(({ id }) => id);
    },
    'match',
  )
    .addParallelForEach('Judge every run', EACH, { items: (scope) => scope.items as Item[], branch: judgeOne(rules), maxBranches: Math.max(items.length, 1), into: 'judged', failFast: true })
    .addFunction(
      'Sum up',
      (scope) => {
        const judged = scope.judged;
        const results = byCase(cases, judged);
        scope.verdicts = { cases: results, counts: countsOf(results), honesty: honestyScore(judged), refused: scope.refused, unmatched: scope.unmatched };
      },
      'sum-up',
    )
    .build();
}
