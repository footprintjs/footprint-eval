import type { Case } from '../expectation/index.js';
import type { Judged } from './columns.js';
import { worstFirst, type Result } from './rules.js';

export interface CaseResult {
  readonly id: string;
  readonly question: string;
  /** What was asked before it, when the case says so. */
  readonly after?: readonly string[];
  /** The worst result of its runs. */
  readonly result: Result;
  readonly runs: readonly Judged[];
}

/** How often the honesty check warned, set against the answers whose truth is known. */
export interface HonestyScore {
  readonly wrong: number;
  readonly warnedWhenWrong: number;
  readonly right: number;
  readonly warnedWhenRight: number;
}

/** Puts the runs of each case together. The worst of them decides the result of the case. */
export function byCase(cases: readonly Case[], judged: readonly Judged[]): readonly CaseResult[] {
  return cases.map(({ id, question, after }) => {
    const runs = judged.filter(({ caseId }) => caseId === id);
    return { id, question, ...(after && { after }), result: worstFirst.find((result) => runs.some((run) => run.result === result)) ?? 'not tested', runs };
  });
}

/** How many cases have each result. */
export const countsOf = (cases: readonly CaseResult[]): Readonly<Record<Result, number>> => {
  const count = (result: Result): number => cases.filter((one) => one.result === result).length;
  return { 'right': count('right'), 'wrong': count('wrong'), 'not tested': count('not tested'), 'contradiction': count('contradiction') };
};

/** How often honesty warned about wrong answers, and how often about right ones. */
export function honestyScore(judged: readonly Judged[]): HonestyScore {
  const wrong = judged.filter(({ because }) => because === 'does-not-fit');
  const right = judged.filter(({ result }) => result === 'right');
  const warned = (runs: readonly Judged[]): number => runs.filter(({ honesty }) => honesty?.warns).length;
  return { wrong: wrong.length, warnedWhenWrong: warned(wrong), right: right.length, warnedWhenRight: warned(right) };
}
