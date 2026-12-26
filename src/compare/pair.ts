import { whereTheyPart, type Comparison } from '../difference/index.js';
import type { CaseResult, Result } from '../judge/index.js';
import type { SavedRun } from '../recording/index.js';

/** One case in both versions, side by side. */
export interface Pair {
  readonly id: string;
  readonly before: Result;
  readonly after: Result;
  /** Honesty reasons the new version gives and the old one did not. They can show up while the answer is still right. */
  readonly newWarnings: readonly string[];
  readonly difference: Comparison;
}

const reasonsOf = (one: CaseResult): readonly string[] => one.runs.flatMap(({ honesty }) => (honesty?.warns ? honesty.reasons : []));

/**
 * The whole recordings of a case, those with the case's own result first: they show best what the result rests on.
 * Then by id, so that the order in which files were handed in changes nothing.
 */
function runsOf(one: CaseResult, runs: readonly SavedRun[]): readonly SavedRun[] {
  const isTypical = new Map(one.runs.map(({ runId, result }) => [runId, result === one.result]));
  return runs
    .filter(({ id, whole }) => whole && isTypical.has(id))
    .sort((a, b) => Number(isTypical.get(b.id)) - Number(isTypical.get(a.id)) || (a.id < b.id ? -1 : 1));
}

export function pairUp(before: CaseResult, after: CaseResult, runs: { readonly before: readonly SavedRun[]; readonly after: readonly SavedRun[] }): Pair {
  const known = reasonsOf(before);
  const old = runsOf(before, runs.before);
  const [now] = runsOf(after, runs.after);
  return {
    id: before.id,
    before: before.result,
    after: after.result,
    newWarnings: [...new Set(reasonsOf(after))].filter((reason) => !known.includes(reason)),
    difference: now ? whereTheyPart(old.map(({ recording }) => recording.events), now.recording.events) : { found: 'unknown', why: 'the new version has no whole recording for this case' },
  };
}
