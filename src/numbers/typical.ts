import type { RunNumbers } from './took.js';

/** What is counted in every run, and compared between two versions. */
export type Measure = 'seconds' | 'modelCalls' | 'toolCalls' | 'tokens' | 'dollars';

/** The one in the middle. With an even number of them, half way between the two in the middle. */
export function middleOf(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return (sorted[Math.floor((sorted.length - 1) / 2)]! + sorted[Math.ceil((sorted.length - 1) / 2)]!) / 2;
}

const meanOf = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

/** One kind of number, in every run of one question. */
export interface OneQuestion {
  readonly values: readonly number[];
  /** How many runs came to no answer. Nobody knows what they would have taken. */
  readonly leftOut: number;
  /** How many others do not have this number. They are often the long ones, so the rest says nothing about the question. */
  readonly missing: number;
}

/** One kind of number, question by question. */
export function byQuestion(runs: readonly RunNumbers[], what: Measure): ReadonlyMap<string, OneQuestion> {
  const all = new Map<string, OneQuestion>();
  for (const run of runs) {
    const { values, leftOut, missing } = all.get(run.question) ?? { values: [], leftOut: 0, missing: 0 };
    const value = run[what];
    all.set(run.question, { values: value === undefined ? values : [...values, value], leftOut: leftOut + (run.leftOut === true ? 1 : 0), missing: missing + (value === undefined && run.leftOut !== true ? 1 : 0) });
  }
  return all;
}

/** One number for one question. */
const typicalIn = (what: Measure, values: readonly number[]): number => (what === 'seconds' ? middleOf : meanOf)(values);

/**
 * One number for all questions: of each question the middle run for seconds, and the average for everything else, and then the average of the questions.
 * So every question counts the same. Otherwise a version would look slow only because a slow question was asked more often.
 */
export const typicalOf = (what: Measure, questions: readonly (readonly number[])[]): number => meanOf(questions.map((values) => typicalIn(what, values)));
