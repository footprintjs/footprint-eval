import type { SavedRun } from '../recording/index.js';
import type { Prices } from './price.js';
import { tookOf, type Measure, type RunNumbers } from './took.js';
import { byQuestion, everyRun, typicalOf, usualOf } from './typical.js';

/** What one version took. It stands beside the results and never changes one. Every question counts the same, however often it was asked. A run without an answer counts like a usual run of its question, or with what it had taken by then when that is more. A number that is missing in a run with an answer is not known for the version either. */
export interface Numbers {
  /** Until the answer. `middle`: of each question its middle run, and the average of those. `slowest`: the slowest run of all, also when it came to no answer. */
  readonly seconds?: { readonly middle: number; readonly slowest: number };
  /** On average for a run, as are the next two. */
  readonly modelCalls?: number;
  readonly toolCalls?: number;
  readonly tokens?: number;
  /** Only when you gave a price. */
  readonly dollars?: {
    /** On average for a run. */
    readonly perRun?: number;
    /** What is known of everything that was spent, also in runs that broke off. Absent when nothing is known. */
    readonly together?: number;
    /** False when the cost of something is not known, and when there is no run at all. Then it was at least `together`. */
    readonly isAll: boolean;
  };
  /** What is not known, and in how many runs. */
  readonly notKnown: readonly { readonly what: string; readonly runs: number }[];
  /** Every run that asks one of the questions, once, with its steps. */
  readonly runs: readonly RunNumbers[];
}

/** What stands beside an evaluation when you ask for it. */
export interface WithNumbers {
  readonly numbers?: Numbers;
}

function moneyOf(runs: readonly RunNumbers[], perRun: number | undefined, unread: number): NonNullable<Numbers['dollars']> {
  const [together, isAll] = [runs.reduce((sum, { spent }) => sum + (spent?.dollars ?? 0), 0), unread === 0 && runs.length > 0 && runs.every(({ spent }) => spent?.isAll === true)];
  return { ...(perRun !== undefined && { perRun }), ...((isAll || together > 0) && { together }), isAll };
}

/** What all runs of one version took. Hand in only the runs that ask one of your questions, and how many files could not be read: nobody knows what those cost. */
export function numbersOf(saved: readonly SavedRun[], prices?: Prices, unread = 0): Numbers {
  const runs = saved.map((run) => tookOf(run, prices));
  const [slowest, reasons] = [runs.reduce((most, { seconds, atLeast }) => Math.max(most, seconds ?? atLeast?.seconds ?? 0), 0), [...Array.from({ length: unread }, () => 'the file was not read, so nothing of it counts here'), ...runs.flatMap(({ notKnown }) => notKnown)]];
  const typical = (what: Measure): number | undefined => {
    const questions = [...byQuestion(runs, what).values()];
    const answered = questions.flatMap(({ values }) => (values.length > 0 ? [values] : []));
    // Without the runs that do not have the number, often the long ones, a version would look quick or cheap.
    if (answered.length === 0 || questions.some(({ missing }) => missing > 0)) return undefined;
    // Nobody knows what is usual for a question that never got an answer, so the others have to do.
    return typicalOf(what, questions.map((one) => everyRun(one, usualOf(what, one.values) ?? typicalOf(what, answered))));
  };
  const [middle, modelCalls, toolCalls, tokens] = [typical('seconds'), typical('modelCalls'), typical('toolCalls'), typical('tokens')];
  return {
    ...(middle !== undefined && { seconds: { middle, slowest } }),
    ...(modelCalls !== undefined && { modelCalls }),
    ...(toolCalls !== undefined && { toolCalls }),
    ...(tokens !== undefined && { tokens }),
    ...(prices !== undefined && { dollars: moneyOf(runs, typical('dollars'), unread) }),
    notKnown: [...new Set(reasons)].map((what) => ({ what, runs: reasons.filter((one) => one === what).length })),
    runs,
  };
}
