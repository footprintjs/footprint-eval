import type { CaseResult } from '../judge/index.js';
import type { NumberKind, Strategy } from '../strategy/index.js';
import { byQuestion, counting, usualOf } from './byQuestion.js';

/** The number of one strategy in one version. */
export interface OwnNumber extends NumberKind {
  /** The strategy, which is also its column. */
  readonly name: string;
  /** On average for a run, and every question counts the same. Absent when no run has the number, as are the next two. */
  readonly usual?: number;
  readonly least?: number;
  readonly most?: number;
  /** On how many runs it rests. */
  readonly runs: number;
  /** In how many runs nobody knows it: the strategy gave none, or there was no answer to look at. */
  readonly notKnown: number;
}

/** What stands beside a result when a strategy counts something. */
export interface WithOwnNumbers {
  readonly ownNumbers?: readonly OwnNumber[];
}

/** What is usual in one version, for every strategy that counts something. */
export const ownNumbers = (cases: readonly CaseResult[], strategies: readonly Strategy[], other: readonly CaseResult[] = []): readonly OwnNumber[] =>
  counting(strategies, cases, other).map((kind) => {
    const questions = [...byQuestion(cases, kind.name).values()];
    const [told, values] = [questions.map((one) => one.values).filter(({ length }) => length > 0), questions.flatMap((one) => one.values)];
    const known = values.length > 0 && { usual: usualOf(told), least: values.reduce((a, b) => Math.min(a, b)), most: values.reduce((a, b) => Math.max(a, b)) };
    return { ...kind, ...known, runs: values.length, notKnown: questions.reduce((sum, { missing }) => sum + missing, 0) };
  });
