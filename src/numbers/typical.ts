import type { RunNumbers } from './took.js';

/** What is counted in every run, and compared between two versions. */
export type Measure = 'seconds' | 'modelCalls' | 'toolCalls' | 'tokens' | 'dollars';

/** The one in the middle. With an even number of them, half way between the two in the middle. */
export function middleOf(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return (sorted[Math.floor((sorted.length - 1) / 2)]! + sorted[Math.ceil((sorted.length - 1) / 2)]!) / 2;
}

const meanOf = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

/** Every known number of one kind, question by question. */
export function byQuestion(runs: readonly RunNumbers[], what: Measure): ReadonlyMap<string, readonly number[]> {
  const all = new Map<string, number[]>();
  for (const run of runs) {
    const value = run[what];
    if (value !== undefined) all.set(run.question, [...(all.get(run.question) ?? []), value]);
  }
  return all;
}

/** One number for one question. */
export const typicalIn = (what: Measure, values: readonly number[]): number => (what === 'seconds' ? middleOf : meanOf)(values);

/**
 * One number for all questions: of each question the middle run for seconds, and the average for everything else, and then the average of the questions.
 * So every question counts the same. Otherwise a version would look slow only because a slow question was asked more often.
 */
export const typicalOf = (what: Measure, questions: readonly (readonly number[])[]): number => meanOf(questions.map((values) => typicalIn(what, values)));
