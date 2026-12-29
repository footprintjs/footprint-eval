import type { Measure, RunNumbers } from './took.js';

/** The one in the middle. With an even number of them, half way between the two in the middle. */
export function middleOf(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return (sorted[Math.floor((sorted.length - 1) / 2)]! + sorted[Math.ceil((sorted.length - 1) / 2)]!) / 2;
}

const meanOf = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

/** One kind of number, in every run of one question. */
export interface OneQuestion {
  readonly values: readonly number[];
  /** What the runs without an answer had taken by then. Nobody knows what the rest would have taken. */
  readonly atLeast: readonly number[];
  /** How many others do not have this number. They are often the long ones, so the rest says nothing about the question. */
  readonly missing: number;
}

/** One kind of number, question by question. The same words after something else are another question. */
export function byQuestion(runs: readonly RunNumbers[], what: Measure): ReadonlyMap<string, OneQuestion> {
  const all = new Map<string, OneQuestion>();
  for (const { question: words, after = [], atLeast: soFar, [what]: value } of runs) {
    const question = JSON.stringify([words, ...after]);
    const { values, atLeast, missing } = all.get(question) ?? { values: [], atLeast: [], missing: 0 };
    if (soFar !== undefined) all.set(question, { values, atLeast: [...atLeast, soFar[what] ?? 0], missing });
    else all.set(question, value === undefined ? { values, atLeast, missing: missing + 1 } : { values: [...values, value], atLeast, missing });
  }
  return all;
}

/** What a usual run with an answer takes: the middle one for seconds, and the average for everything else. Nothing without an answer. */
export const usualOf = (what: Measure, values: readonly number[]): number | undefined => (values.length === 0 ? undefined : (what === 'seconds' ? middleOf : meanOf)(values));

/** Every run of a question. One without an answer counts like a usual one, or with what it had taken by then when that is more. So breaking off early makes nothing look quick, and going in circles does not go unseen. */
export const everyRun = ({ values, atLeast }: OneQuestion, usual: number): readonly number[] => [...values, ...atLeast.map((soFar) => Math.max(soFar, usual))];

/**
 * One number for all questions: first one for each question, and then the average of those.
 * So every question counts the same. Otherwise a version would look slow only because a slow question was asked more often.
 */
export const typicalOf = (what: Measure, questions: readonly (readonly number[])[]): number => meanOf(questions.map((values) => usualOf(what, values)!));
