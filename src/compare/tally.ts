import type { CaseResult } from '../judge/index.js';

/** How the runs of one case came out in one version. */
export interface Tally {
  readonly right: number;
  readonly wrong: number;
  /** Runs that show nothing, neither right nor wrong. A run that does not exist is not one of them. */
  readonly notTested: number;
}

/** Counts the runs of one case by their result. A case without a run counts nothing. */
export function tallyOf({ runs }: CaseResult): Tally {
  const count = (result: string): number => runs.filter((run) => run.result === result && run.runId !== undefined).length;
  return { right: count('right'), wrong: count('wrong'), notTested: count('not tested') };
}

/** Is there a run that is right or wrong? One that shows nothing does not count. */
export const wasJudged = ({ right, wrong }: Tally): boolean => right + wrong > 0;

/** Is the new version right less often, more often, or equally often? Shares are compared, so more runs on one side do not make it look worse. */
export type Share = 'less' | 'more' | 'same';

/** Is the new version right less often, more often, or equally often? */
export function shareNow(before: Tally, after: Tally): Share {
  const difference = after.right * (before.right + before.wrong) - before.right * (after.right + after.wrong);
  return difference < 0 ? 'less' : difference > 0 ? 'more' : 'same';
}
