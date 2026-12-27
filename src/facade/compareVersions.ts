import { compareChart, type Changes } from '../compare/index.js';
import { admitCases, type Case } from '../expectation/index.js';
import { readAll } from '../recording/index.js';
import { admitStrategies } from '../strategy/index.js';
import { usualAtOnce, type Bring } from './evaluate.js';
import { runChart } from './runChart.js';

/**
 * Judges two versions of an agent on the same questions, and shows for each case what changed and where it started.
 * Give both versions the same number of runs per question, best five or more. With three or fewer on both sides every change may be chance,
 * and `before` needs at least two: what differs between them is noise.
 * Every strategy looks at the runs of both versions, so an AI judge you bring is asked, and paid, for both.
 */
export async function compareVersions(input: {
  readonly cases: readonly Case[];
  readonly before: readonly unknown[];
  readonly after: readonly unknown[];
} & Bring): Promise<Changes> {
  const { before, after, strategies = [], atOnce = usualAtOnce } = input;
  const cases = admitCases(input.cases);
  const own = admitStrategies(strategies, atOnce);
  const { state } = await runChart<{ changes: Changes }>(compareChart(cases, readAll(before), readAll(after), own, atOnce));
  return state.changes;
}
