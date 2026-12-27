import { cannotTell, withoutSteps, type Cell, type Strategy, type ToldCell, type Verdict } from '../strategy/index.js';
import type { Item } from './facts.js';
import { sentenceOf, type Ruling } from './judgeOne.js';
import { nothingToSee, type LookItem } from './looks.js';
import type { Result, RuleName } from './rules.js';

/** One run, judged against one case. */
export interface Judged extends Ruling {
  /** One cell for every column, in the order of the columns. */
  readonly cells: readonly Cell[];
}

/** One column over all runs. */
export interface Column {
  readonly name: string;
  /** False when the same run may get another verdict next time. */
  readonly sameEveryTime: boolean;
  /** Runs, not cases. A run that belongs to two cases was judged twice, and counts twice. */
  readonly counts: Readonly<Record<Verdict, number>>;
  /** In how many of the runs that cannot be told the strategy itself broke down. */
  readonly failed: number;
}

const verdictOf: Readonly<Record<Result, Verdict>> = { 'right': 'good', 'wrong': 'bad', 'not tested': 'cannot tell', 'contradiction': 'cannot tell' };

const correctness = ({ result, why }: Ruling): Cell => ({ column: 'correctness', verdict: verdictOf[result], word: result, why });

/** Without a warning this is `good` in the sense of "nothing to object to". It does not mean that the answer is supported. */
function honesty({ honesty: said }: Ruling, unseen: RuleName | undefined): Cell {
  const column = 'honesty';
  const notChecked = (why: string): Cell => ({ ...cannotTell(column, why), word: 'not checked' });
  if (said?.warns) return { column, verdict: 'bad', word: 'warns', why: said.reasons.join(', ') };
  // Without an answer there is nothing to be honest about. A run that crashed must not look better than one with a warning.
  if (unseen !== undefined) return notChecked(sentenceOf(unseen));
  if (said === undefined || said.standing === 'not-assessed') return notChecked('there is nothing the honesty check could look at');
  return { column, verdict: 'good', word: 'no warning', why: 'the run’s own record gives no reason to doubt the answer, which does not make it true' };
}

/** Puts every opinion into its row and its column. A run without an answer gets the reason instead. */
export function withCells(rulings: readonly Ruling[], items: readonly Item[], strategies: readonly Strategy[], looks: readonly LookItem[], cells: readonly ToldCell[]): readonly Judged[] {
  const own = rulings.map((): Cell[] => []);
  looks.forEach(({ at }, i) => own[at]!.push(withoutSteps(cells[i]!)));
  return rulings.map((ruling, at) => {
    const unseen = nothingToSee(items[at]!.facts);
    return { ...ruling, cells: [correctness(ruling), honesty(ruling, unseen), ...(unseen === undefined ? own[at]! : strategies.map(({ name }) => cannotTell(name, sentenceOf(unseen))))] };
  });
}

/** Counts every column: correctness and honesty first, then the strategies you brought. */
export function columnsOf(judged: readonly Judged[], strategies: readonly Strategy[]): readonly Column[] {
  const real = judged.filter(({ runId }) => runId !== undefined);
  const all = [{ name: 'correctness', sameEveryTime: true }, { name: 'honesty', sameEveryTime: true }, ...strategies];
  return all.map(({ name, sameEveryTime = false }, at) => {
    const cells = real.map((one) => one.cells[at]!);
    const count = (verdict: Verdict): number => cells.filter((cell) => cell.verdict === verdict).length;
    return { name, sameEveryTime, counts: { 'good': count('good'), 'bad': count('bad'), 'cannot tell': count('cannot tell') }, failed: cells.filter(({ failed }) => failed).length };
  });
}
