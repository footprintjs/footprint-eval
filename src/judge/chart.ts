import { flowChart } from 'footprintjs';

import type { Case } from '../expectation/index.js';
import type { Refused, SavedRun } from '../recording/index.js';
import type { Strategy, ToldCell } from '../strategy/index.js';
import { columnsOf, withCells, type Column } from './columns.js';
import { itemsOf, withHonesty, type Item } from './facts.js';
import { judgeOne, type Ruling } from './judgeOne.js';
import { lookOnce, looksOf, type LookItem } from './looks.js';
import { byCase, countsOf, honestyScore, type CaseResult, type HonestyScore } from './sumUp.js';
import { rules as allRules, type Result, type Rule } from './rules.js';

/** What an evaluation leaves behind. */
export interface Verdicts {
  readonly cases: readonly CaseResult[];
  /** Cases, not runs. Only correctness decides them. */
  readonly counts: Readonly<Record<Result, number>>;
  /** Correctness, honesty, and one for every strategy you brought. There is no total, because it would hide which column is bad. */
  readonly columns: readonly Column[];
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
  rulings: Ruling[];
  looks: readonly LookItem[];
  cells: ToldCell[];
  verdicts: Verdicts;
}

export interface JudgeInput {
  readonly cases: readonly Case[];
  readonly runs: readonly SavedRun[];
  readonly refused: readonly Refused[];
  readonly strategies?: readonly Strategy[];
  /** How many looks may run at the same time. */
  readonly atOnce?: number;
}

/** Where the runs that are judged stand in the record. `why` finds one run by it. */
export const EACH = 'each';
/** Where the looks of the strategies stand in the record. */
export const LOOKS = 'looks';

/** The evaluation as a flowchart: line up cases and runs, judge each pair on its own, let every strategy look, sum up. */
export function judgeChart({ cases, runs, refused, strategies = [], atOnce = 1 }: JudgeInput, rules: readonly Rule[] = allRules) {
  const items = itemsOf(cases, runs);
  const looks = looksOf(items, strategies);
  return flowChart<State>(
    'Match every run to its case',
    async (scope) => {
      scope.items = await withHonesty(items, runs);
      scope.looks = looks;
      scope.refused = refused;
      scope.unmatched = runs.filter((run) => !cases.some(({ question }) => question === run.question)).map(({ id }) => id);
    },
    'match',
    { description: 'By the question. The facts about every run are collected here too' },
  )
    .addParallelForEach('Judge every run', EACH, { items: (scope) => scope.items as Item[], branch: judgeOne(rules), maxBranches: Math.max(items.length, 1), into: 'rulings', failFast: true }, 'Each one on its own, with the same fixed rules')
    .addParallelForEach('Let every strategy look', LOOKS, { items: (scope) => scope.looks as LookItem[], branch: lookOnce(strategies, items, cases, runs), maxBranches: Math.max(looks.length, 1), into: 'cells', failFast: true, concurrency: atOnce }, 'Every one you brought, at every whole run that ended with an answer')
    .addFunction(
      'Sum up',
      (scope) => {
        const judged = withCells(scope.rulings, items, strategies, looks, scope.cells);
        const results = byCase(cases, judged);
        scope.verdicts = { cases: results, counts: countsOf(results), columns: columnsOf(judged, strategies), honesty: honestyScore(judged), refused: scope.refused, unmatched: scope.unmatched };
      },
      'sum-up',
      'One result for every case, and one column for every strategy. There is no total, because it would hide which column is bad',
    )
    .build();
}
