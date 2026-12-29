import type { SavedRun } from '../recording/index.js';
import type { Prices } from './price.js';
import { tookOf, type RunNumbers } from './took.js';

/** What one version took. It stands beside the results and never changes one. */
export interface Numbers {
  /** Until the answer. */
  readonly seconds?: { readonly middle: number; readonly slowest: number };
  /** On average for a run that came to an answer, as are the next two. */
  readonly modelCalls?: number;
  readonly toolCalls?: number;
  readonly tokens?: number;
  /** Only when you gave a price. */
  readonly dollars?: {
    /** On average for a run that came to an answer. */
    readonly perRun?: number;
    /** Everything that was spent, also in runs that broke off. */
    readonly together: number;
    /** False when the cost of a step is not known. Then it was at least `together`. */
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

/** The one in the middle. With an even number of them, half way between the two in the middle. */
export function middleOf(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return (sorted[Math.floor((sorted.length - 1) / 2)]! + sorted[Math.ceil((sorted.length - 1) / 2)]!) / 2;
}

/** The average. */
export const meanOf = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

/** Every known number of one kind. */
export const allOf = (runs: readonly RunNumbers[], kind: 'seconds' | 'modelCalls' | 'toolCalls' | 'tokens' | 'dollars'): readonly number[] => runs.flatMap((run) => run[kind] ?? []);

function moneyOf(runs: readonly RunNumbers[]): NonNullable<Numbers['dollars']> {
  const perRun = allOf(runs, 'dollars');
  return { ...(perRun.length > 0 && { perRun: meanOf(perRun) }), together: runs.reduce((sum, { spent }) => sum + (spent?.dollars ?? 0), 0), isAll: runs.every(({ spent }) => spent?.isAll === true) };
}

/** What all runs of one version took. Hand in only the runs that ask one of your questions. */
export function numbersOf(saved: readonly SavedRun[], prices?: Prices): Numbers {
  const runs = saved.map((run) => tookOf(run, prices));
  const [seconds, reasons] = [allOf(runs, 'seconds'), runs.flatMap(({ notKnown }) => notKnown)];
  const mean = (kind: 'modelCalls' | 'toolCalls' | 'tokens') => {
    const values = allOf(runs, kind);
    return values.length === 0 ? {} : { [kind]: meanOf(values) };
  };
  return {
    ...(seconds.length > 0 && { seconds: { middle: middleOf(seconds), slowest: seconds.reduce((most, one) => Math.max(most, one)) } }),
    ...mean('modelCalls'),
    ...mean('toolCalls'),
    ...mean('tokens'),
    ...(prices !== undefined && { dollars: moneyOf(runs) }),
    notKnown: [...new Set(reasons)].map((what) => ({ what, runs: reasons.filter((one) => one === what).length })),
    runs,
  };
}
