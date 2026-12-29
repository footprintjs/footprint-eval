import { mayBeChance } from '../chance/index.js';
import { shareNow } from '../change/index.js';
import type { CaseResult } from '../judge/index.js';

/** What one strategy said about the runs of one case in one version. */
export interface ColumnTally {
  readonly good: number;
  readonly bad: number;
  readonly cannotTell: number;
}

/** What happened to one case in one column. It never changes whether the case broke. */
export interface ColumnChange {
  readonly column: string;
  readonly before: ColumnTally;
  readonly after: ColumnTally;
  /** `worse`: good less often than before. `cannot tell`: a version has no run that is good or bad. */
  readonly change: 'worse' | 'better' | 'same' | 'cannot tell';
  /** For `worse` and `better`. The more columns there are, the more uneven it has to be, because with many columns one looks worse by luck. */
  readonly mayBeChance?: boolean;
}

function tallyOf({ runs }: CaseResult, at: number): ColumnTally {
  const verdicts = runs.filter(({ runId }) => runId !== undefined).map(({ cells }) => cells[at]!.verdict);
  const count = (wanted: string): number => verdicts.filter((one) => one === wanted).length;
  return { good: count('good'), bad: count('bad'), cannotTell: count('cannot tell') };
}

const counted = ({ good, bad }: ColumnTally) => ({ right: good, wrong: bad, notTested: 0 });
const changeOf = { less: 'worse', more: 'better', same: 'same' } as const;

/** Every column but correctness, which is the change of the case itself. */
export function columnChanges(before: CaseResult, after: CaseResult): readonly ColumnChange[] {
  const names = (after.runs[0]?.cells ?? []).map(({ column }) => column);
  return names.flatMap((column, at): ColumnChange[] => {
    if (column === 'correctness') return [];
    const [old, now] = [tallyOf(before, at), tallyOf(after, at)];
    if (old.good + old.bad === 0 || now.good + now.bad === 0) return [{ column, before: old, after: now, change: 'cannot tell' }];
    const change = changeOf[shareNow(counted(old), counted(now))];
    return [{ column, before: old, after: now, change, ...(change !== 'same' && { mayBeChance: mayBeChance(counted(old), counted(now), names.length - 1) }) }];
  });
}
