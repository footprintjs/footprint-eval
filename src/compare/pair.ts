import { whereTheyPart, type Comparison } from '../difference/index.js';
import type { CaseResult, Result } from '../judge/index.js';
import type { SavedRun } from '../recording/index.js';
import { shareNow, tallyOf, type Share, type Tally } from './tally.js';

/** One case in both versions, side by side. */
export interface Pair {
  readonly id: string;
  readonly before: Result;
  readonly after: Result;
  /** How many runs were right, wrong or showed nothing. Two results say little without these. */
  readonly runs: { readonly before: Tally; readonly after: Tally };
  /** Honesty reasons the new version gives and the old one did not. They can show up while the answer is still right. */
  readonly newWarnings: readonly string[];
  readonly difference: Comparison;
}

const reasonsOf = (one: CaseResult): readonly string[] => one.runs.flatMap(({ honesty }) => (honesty?.warns ? honesty.reasons : []));

/** The whole recordings of a case, by id, so that the order in which files were handed in changes nothing. */
function runsOf(one: CaseResult, runs: readonly SavedRun[]): readonly SavedRun[] {
  const mine = new Set(one.runs.map(({ runId }) => runId));
  return runs.filter(({ id, whole }) => whole && mine.has(id)).sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** The new run that shows best what changed: a wrong one when the case broke, and a right one when it was fixed. */
function telling(after: CaseResult, runs: readonly SavedRun[], share: Share): SavedRun | undefined {
  const wanted: Result = share === 'less' ? 'wrong' : share === 'more' ? 'right' : after.result;
  const those = new Set(after.runs.filter(({ result }) => result === wanted).map(({ runId }) => runId));
  return runs.find(({ id }) => those.has(id)) ?? runs[0];
}

export function pairUp(before: CaseResult, after: CaseResult, runs: { readonly before: readonly SavedRun[]; readonly after: readonly SavedRun[] }): Pair {
  const known = reasonsOf(before);
  const tallies = { before: tallyOf(before), after: tallyOf(after) };
  const old = runsOf(before, runs.before);
  const now = telling(after, runsOf(after, runs.after), shareNow(tallies.before, tallies.after));
  return {
    id: before.id,
    before: before.result,
    after: after.result,
    runs: tallies,
    newWarnings: [...new Set(reasonsOf(after))].filter((reason) => !known.includes(reason)),
    difference: now ? whereTheyPart(old.map(({ recording }) => recording.events), now.recording.events) : { found: 'unknown', why: 'the new version has no whole recording for this case' },
  };
}
