import type { CaseResult } from '../judge/index.js';
import type { NumberKind, Strategy } from '../strategy/index.js';

/** One question, and the number in each of its runs. */
export interface Question {
  readonly values: readonly number[];
  /** In how many of its runs the number is not known. */
  readonly missing: number;
}

/** The plain average. */
export const meanOf = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;
/** First one average for each question, and then the average of those. So every question counts the same, however often it was asked. */
export const usualOf = (questions: readonly (readonly number[])[]): number => meanOf(questions.map(meanOf));

const numberIn = ({ cells }: CaseResult['runs'][number], name: string): number | undefined => cells.find(({ column }) => column === name)?.number;

/** Each strategy that counts something, and what. One that gives back a number without saying what it counts is among them too. */
export const counting = (strategies: readonly Strategy[], ...versions: readonly (readonly CaseResult[])[]): readonly ({ readonly name: string } & NumberKind)[] =>
  strategies
    .filter(({ name, number }) => number !== undefined || versions.some((cases) => cases.some(({ runs }) => runs.some((run) => numberIn(run, name) !== undefined))))
    .map(({ name, number }) => ({ name, ...number }));

/** The numbers of one strategy, question by question. A run that belongs to two cases was looked at twice, and is one run all the same. */
export function byQuestion(cases: readonly CaseResult[], name: string): ReadonlyMap<string, Question> {
  const all = new Map<string, Map<string, number[]>>();
  for (const { question, after = [], runs } of cases) {
    const words = JSON.stringify([question, ...after]);
    const mine = all.get(words) ?? new Map<string, number[]>();
    for (const run of runs) {
      if (run.runId === undefined) continue;
      const value = numberIn(run, name);
      mine.set(run.runId, [...(mine.get(run.runId) ?? []), ...(value === undefined ? [] : [value])]);
    }
    if (mine.size > 0) all.set(words, mine);
  }
  return new Map([...all].map(([words, runs]) => {
    const known = [...runs.values()].filter((values) => values.length > 0);
    return [words, { values: known.map(meanOf), missing: runs.size - known.length }];
  }));
}
