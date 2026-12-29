import type { Count } from '../chance/index.js';
import type { CaseResult } from '../judge/index.js';

/** How the runs of one question came out in one version, in one respect. */
export interface Side extends Count {
  /** Runs that say neither. */
  readonly unjudged: number;
}

type Run = CaseResult['runs'][number];
const verdictOf = ({ cells }: Run, name: string) => cells.find(({ column }) => column === name)!.verdict;
/** A run that crashed is counted as a crash, and not once more as an answer that a column did not judge. */
const crashed = ({ because }: Run): boolean => because === 'failed';
/** A whole answer to a question whose right answer nobody knows. Not when the agent was stopped before it was done, because then a known answer would not count either. */
const isOpenAnswer = ({ because, stoppedEarly }: Run): boolean => because === 'answer-unknown' && !stoppedEarly;
/** Right, wrong, or an answer whose question nobody has answered yet. Every other run is an objection of its own. */
export const isSettled = (run: Run): boolean => run.result === 'right' || run.result === 'wrong' || isOpenAnswer(run);

function count({ runs }: CaseResult, wayOf: (run: Run) => keyof Side | undefined): Side {
  const ways = runs.filter(({ runId }) => runId !== undefined).map(wayOf);
  const many = (way: keyof Side): number => ways.filter((one) => one === way).length;
  return { right: many('right'), wrong: many('wrong'), unjudged: many('unjudged') };
}

/** Does nobody know the right answer to this question yet? */
export const isOpen = (...versions: readonly CaseResult[]): boolean => versions.some(({ runs }) => runs.some(({ because }) => because === 'answer-unknown'));

/** Right and wrong answers. */
export const answersIn = (one: CaseResult): Side => count(one, ({ result }) => (result === 'right' || result === 'wrong' ? result : 'unjudged'));

/** Answers and crashes, for a question whose right answer nobody knows. */
export const crashesIn = (one: CaseResult): Side => count(one, (run) => (isOpenAnswer(run) ? 'right' : crashed(run) ? 'wrong' : 'unjudged'));

/** What one column calls good and bad. */
export const columnIn = (name: string) => (one: CaseResult): Side => count(one, (run) => (crashed(run) ? undefined : ({ 'good': 'right', 'bad': 'wrong', 'cannot tell': 'unjudged' } as const)[verdictOf(run, name)]));

/** Answers about which one column said good or bad, and answers about which it had to and did not. It has to only where the run was judged. */
export const toldIn = (name: string) => (one: CaseResult): Side => count(one, (run) => (crashed(run) ? undefined : verdictOf(run, name) !== 'cannot tell' ? 'right' : isSettled(run) ? 'wrong' : undefined));
