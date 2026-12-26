import { compareChart, type Changes } from '../compare/index.js';
import { admitCases, type Case } from '../expectation/index.js';
import { readAll } from '../recording/index.js';
import { runChart } from './runChart.js';

/**
 * Judges two versions of an agent on the same questions, and shows for each case what changed and where it started.
 * Give `before` at least two runs per question: what differs between them is noise, and everything else is a real change.
 */
export async function compareVersions(input: {
  readonly cases: readonly Case[];
  readonly before: readonly unknown[];
  readonly after: readonly unknown[];
}): Promise<Changes> {
  admitCases(input.cases);
  const { state } = await runChart<{ changes: Changes }>(compareChart(input.cases, readAll(input.before), readAll(input.after)));
  return state.changes;
}
