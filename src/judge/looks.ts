import { flowChart } from 'footprintjs';

import type { Case } from '../expectation/index.js';
import type { SavedRun } from '../recording/index.js';
import { ask, lookAt, type Strategy, type ToldCell } from '../strategy/index.js';
import type { Item } from './facts.js';
import type { Facts, RuleName } from './rules.js';

/** One strategy that looks at one run. */
export interface LookItem {
  /** The place of the run among everything that is judged. */
  readonly at: number;
  readonly caseId: string;
  readonly column: string;
}

/** Why there is no answer to look at. Absent when there is one. It is asked before correctness, so a wrong answer is looked at too. */
export function nothingToSee({ hasRun, knowsBefore, whole, failed, ownWords, answered, spoke }: Facts): RuleName | undefined {
  if (!hasRun) return 'no-run';
  if (!knowsBefore) return 'turn-missing';
  if (!whole) return 'cut-off';
  if (failed) return 'failed';
  if (!ownWords) return 'not-its-own-words';
  if (!answered) return 'no-answer';
  return spoke ? undefined : 'said-nothing';
}

/** Every strategy with every whole run that ended with an answer. */
export const looksOf = (items: readonly Item[], strategies: readonly Strategy[]): readonly LookItem[] =>
  items.flatMap(({ caseId, facts }, at) => (nothingToSee(facts) === undefined ? strategies.map(({ name }) => ({ at, caseId, column: name })) : []));

/** One look, as a flowchart of its own. The recording and the strategy stay outside it, so neither ends up in the record. */
export function lookOnce(strategies: readonly Strategy[], items: readonly Item[], cases: readonly Case[], runs: readonly SavedRun[]) {
  const [strategyOf, caseOf, runOf] = [new Map(strategies.map((one) => [one.name, one])), new Map(cases.map((one) => [one.id, one])), new Map(runs.map((one) => [one.id, one]))];
  return ({ at, column }: LookItem) =>
    flowChart<ToldCell>(
      `Ask ${column}`,
      async (scope): Promise<ToldCell> => {
        const { caseId, runId } = items[at]!;
        const cell = await ask(strategyOf.get(column)!, lookAt(caseOf.get(caseId)!, runOf.get(runId!)!));
        return Object.assign(scope, cell) && cell;
      },
      'ask',
      { description: `Ask ${column} about one run. If it breaks down, it spoils only its own column` },
    ).build();
}
