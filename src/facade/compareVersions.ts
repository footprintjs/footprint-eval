import type { Changes } from '../compare/index.js';
import { admitCases, type Case } from '../expectation/index.js';
import { mixUpsBetween } from '../mixUp/index.js';
import { measures, numberChanges } from '../numbers/index.js';
import { ownChanges, ownNumbers } from '../ownNumbers/index.js';
import { readAll } from '../recording/index.js';
import type { NumberedChanges } from '../report/index.js';
import { admitStrategies } from '../strategy/index.js';
import { countWith } from './countWith.js';
import { usualAtOnce, type Bring } from './evaluate.js';

/**
 * Judges two versions of an agent on the same questions, and shows for each case what changed and where it started.
 * Give both versions the same number of runs per question, best five or more. With three or fewer on both sides every change may be chance,
 * and `before` needs at least two: what differs between them is noise.
 * It also says when a file seems to belong to the other version, or when both versions describe the same set-up.
 * Every strategy looks at the runs of both versions, so an AI judge you bring is asked, and paid, for both.
 */
export async function compareVersions(input: {
  readonly cases: readonly Case[];
  readonly before: readonly unknown[];
  readonly after: readonly unknown[];
} & Bring): Promise<NumberedChanges> {
  const { before, after, strategies = [], atOnce = usualAtOnce } = input;
  const cases = admitCases(input.cases);
  const own = admitStrategies(strategies, atOnce);
  const count = countWith(input.numbers, cases);
  const read = [readAll(before), readAll(after)] as const;
  // Loaded only now, so that a program that never compares does not wait for it.
  const [{ compareChart }, { runChart }] = await Promise.all([import('../compare/index.js'), import('../running/index.js')]);
  const { state } = await runChart<{ changes: Changes }>(compareChart(cases, ...read, own, atOnce));
  const { before: was, after: is } = state.changes;
  const mixed = mixUpsBetween(...read, { before: was.cases, after: is.cases });
  const shifts = ownChanges(was.cases, is.cases, own, count === undefined ? 0 : measures.length);
  const counted = (one: Changes['before'], other: Changes['before']) => shifts.length > 0 && { ownNumbers: ownNumbers(one.cases, own, other.cases) };
  const changes = { ...state.changes, before: { ...was, ...counted(was, is), mixUps: mixed.before }, after: { ...is, ...counted(is, was), mixUps: mixed.after }, ...(shifts.length > 0 && { ownNumbers: shifts }), ...(mixed.sameSetUp && { sameSetUp: mixed.sameSetUp }) };
  if (count === undefined) return changes;
  const [old, now] = [count(read[0]), count(read[1])];
  return { ...changes, before: { ...changes.before, numbers: old }, after: { ...changes.after, numbers: now }, numbers: numberChanges(old, now, shifts.length) };
}
