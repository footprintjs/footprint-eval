import type { CaseResult, Result } from '../judge/index.js';
import { cannotTell, changeRules, type Change, type ChangeFacts } from './changeRules.js';
import { shareNow, tallyOf, wasJudged, type Tally } from './tally.js';

/** One case in both versions: its results, and how its runs came out. */
interface Sides {
  readonly before: Result;
  readonly after: Result;
  readonly runs: { readonly before: Tally; readonly after: Tally };
}

/** What the rules look at, for one case in two versions. */
export const factsOf = ({ before, after, runs }: Sides): ChangeFacts => ({
  tested: wasJudged(runs.before) && wasJudged(runs.after),
  share: shareNow(runs.before, runs.after),
  allRight: before === 'right' && after === 'right',
  wasWrong: runs.before.wrong > 0,
});

/** What happened to one case, by the first rule that fits. The flowchart of the comparison takes the same table, and also writes down why. */
export function whatChanged(before: CaseResult, after: CaseResult): Change {
  const facts: Readonly<Record<string, unknown>> = { ...factsOf({ before: before.result, after: after.result, runs: { before: tallyOf(before), after: tallyOf(after) } }) };
  return changeRules.find(({ when }) => Object.entries(when).every(([fact, { eq }]) => facts[fact] === eq))?.then ?? cannotTell.branch;
}
