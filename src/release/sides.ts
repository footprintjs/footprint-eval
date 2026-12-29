import type { Count } from '../chance/index.js';
import type { CaseResult, RuleName } from '../judge/index.js';

/** How the runs of one question came out in one version, in one respect. */
export interface Side extends Count {
  /** Runs that say neither. */
  readonly unjudged: number;
}

type Run = CaseResult['runs'][number];
const cellOf = ({ cells }: Run, name: string) => cells.find(({ column }) => column === name)!;
/** A run that crashed is counted as a crash, and not once more as an answer that a column did not judge. */
const crashed = ({ because }: Run): boolean => because === 'failed';
/** Can a run about which this rule decided hold a whole answer to this question? Every rule stands here, so that a new one cannot be forgotten. */
const mayAnswer: Readonly<Record<RuleName, boolean>> = {
  'earned': true, 'does-not-fit': true, 'answer-unknown': true, 'stopped-early': true, 'tool-not-used': true, 'input-not-known': true, 'other-input': true, 'always-the-same': true,
  'cases-conflict': false, 'no-run': false, 'turn-missing': false, 'cut-off': false, 'failed': false, 'not-its-own-words': false, 'no-answer': false, 'said-nothing': false, 'fact-missing': false,
};
/** An answer without a word is wrong when the right one is known, and still nothing that a column could judge. Honesty also warns about runs without an answer, and that says nothing about any. */
const hasAnswer = ({ because, answer }: Run): boolean => mayAnswer[because] && answer?.trim() !== '';
/** The agent was stopped before it was done, so nobody knows what it would have said. What is wrong already stays wrong. */
const wasStopped = ({ stoppedEarly, result }: Run): boolean => stoppedEarly === true && result !== 'wrong';
/** A finished answer without a word. No column could have said anything about it, so it hides nothing, and nobody may take it for a good one. */
const isEmpty = (run: Run): boolean => (run.because === 'does-not-fit' || run.because === 'said-nothing') && !hasAnswer(run) && !wasStopped(run);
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

/** What one column calls good and bad. Nobody knows what it would have said about an answer that is missing. */
export const columnIn = (name: string) => (one: CaseResult): Side =>
  count(one, (run) => {
    if (crashed(run) || isEmpty(run)) return undefined;
    if (!hasAnswer(run) || wasStopped(run)) return 'unjudged';
    return ({ 'good': 'right', 'bad': 'wrong', 'cannot tell': 'unjudged' } as const)[cellOf(run, name).verdict];
  });

/** Answers about which one column said good or bad, and answers about which it had to and did not. It has to only where the run was judged. Where it broke down, or where there is no whole answer, nobody knows. */
export const toldIn = (name: string) => (one: CaseResult): Side =>
  count(one, (run) => {
    const { verdict, failed } = cellOf(run, name);
    if (crashed(run) || isEmpty(run)) return undefined;
    if (!hasAnswer(run) || failed) return 'unjudged';
    return verdict !== 'cannot tell' ? 'right' : isSettled(run) ? 'wrong' : wasStopped(run) ? 'unjudged' : undefined;
  });
