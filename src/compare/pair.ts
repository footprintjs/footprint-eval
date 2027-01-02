import { shareNow, tallyOf, type Share, type Tally } from '../change/index.js';
import { whereTheyPart, type Comparison } from '../difference/index.js';
import type { CaseResult, Result } from '../judge/index.js';
import { inOrder, type SavedRun } from '../recording/index.js';
import { columnChanges, type ColumnChange } from './columns.js';

/** One case in both versions, side by side. */
export interface Pair {
  readonly id: string;
  readonly before: Result;
  readonly after: Result;
  /** How many runs were right, wrong or showed nothing. Two results say little without these. */
  readonly runs: { readonly before: Tally; readonly after: Tally };
  /** Honesty reasons the new version gives and the old one did not. They can show up while the answer is still right. */
  readonly newWarnings: readonly string[];
  /** Honesty, and one for every strategy you brought. */
  readonly columns: readonly ColumnChange[];
  readonly difference: Comparison;
}

const reasonsOf = (one: CaseResult): readonly string[] => one.runs.flatMap(({ honesty }) => (honesty?.warns ? honesty.reasons : []));

/** The whole recordings of a case, by id, so that the order in which files were handed in changes nothing. */
function runsOf(one: CaseResult, runs: readonly SavedRun[], result?: Result): readonly SavedRun[] {
  const mine = new Set(one.runs.filter((run) => result === undefined || run.result === result).map(({ runId }) => runId));
  return runs.filter(({ id, whole }) => whole && mine.has(id)).sort((a, b) => (a.id < b.id ? -1 : 1));
}

/**
 * What broke is seen between the old right runs and a new wrong one, and what was fixed the other way round.
 * With all old runs together, a fault that showed now and then before would pass for noise.
 */
const toCompare: Readonly<Record<Exclude<Share, 'same'>, { readonly old: Result; readonly now: Result }>> = { less: { old: 'right', now: 'wrong' }, more: { old: 'wrong', now: 'right' } };

function differenceOf(before: CaseResult, after: CaseResult, share: Share, runs: Versions): Comparison {
  const wanted = share === 'same' ? { now: after.result } : toCompare[share];
  const now = runsOf(after, runs.after, wanted.now)[0] ?? runsOf(after, runs.after)[0];
  if (now === undefined) return { found: 'unknown', why: 'the new version has no whole recording for this case' };
  const all = runsOf(before, runs.before);
  const old = 'old' in wanted ? runsOf(before, runs.before, wanted.old) : all;
  if ('old' in wanted && old.length === 1 && all.length > 1) return { found: 'unknown', why: `only 1 old run was ${wanted.old} here, and it takes two to tell noise from a change` };
  // Agents that work side by side are put in one order first. Otherwise chance would look like a change.
  return whereTheyPart(old.map(({ recording }) => inOrder(recording.events)), inOrder(now.recording.events));
}

interface Versions {
  readonly before: readonly SavedRun[];
  readonly after: readonly SavedRun[];
}

/** Puts one case of both versions side by side: its results, its tallies, and where the runs part ways. */
export function pairUp(before: CaseResult, after: CaseResult, runs: Versions): Pair {
  const known = reasonsOf(before);
  const tallies = { before: tallyOf(before), after: tallyOf(after) };
  return {
    id: before.id,
    before: before.result,
    after: after.result,
    runs: tallies,
    newWarnings: [...new Set(reasonsOf(after))].filter((reason) => !known.includes(reason)),
    columns: columnChanges(before, after),
    difference: differenceOf(before, after, shareNow(tallies.before, tallies.after), runs),
  };
}
