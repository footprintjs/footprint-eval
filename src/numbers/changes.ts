import { shiftMayBeChance } from '../chance/index.js';
import { allOf, meanOf, middleOf, type Numbers } from './sumUp.js';

/** What is compared between two versions. */
export type Measure = 'seconds' | 'modelCalls' | 'toolCalls' | 'tokens' | 'dollars';

/** One number in both versions. It says nothing about what is right. */
export interface NumberChange {
  readonly what: Measure;
  /** The middle run for seconds, and the average for everything else. Only runs that came to an answer, about questions that both versions answered. */
  readonly before?: number;
  readonly after?: number;
  readonly change: 'more' | 'less' | 'same' | 'not known';
  /** For `more` and `less`: luck alone makes such a difference more than once in 20 times, shared out among all numbers that are compared. */
  readonly mayBeChance?: boolean;
}

const measures: readonly Measure[] = ['seconds', 'modelCalls', 'toolCalls', 'tokens', 'dollars'];
/** Two averages of the same numbers can differ in their last digit. */
const isSame = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-9 * Math.max(a, b);

function changeOf(what: Measure, before: Numbers, after: Numbers): NumberChange {
  const questions = [...new Set(before.runs.map(({ question }) => question))];
  const of = ({ runs }: Numbers, question: string) => allOf(runs.filter((run) => run.question === question), what);
  const both = questions.map((question) => ({ before: of(before, question), after: of(after, question) })).filter((one) => one.before.length > 0 && one.after.length > 0);
  if (both.length === 0) return { what, change: 'not known' };
  const typical = what === 'seconds' ? middleOf : meanOf;
  const [old, now] = [typical(both.flatMap((one) => one.before)), typical(both.flatMap((one) => one.after))];
  if (isSame(old, now)) return { what, before: old, after: now, change: 'same' };
  const change = now > old ? 'more' : 'less';
  return { what, before: old, after: now, change, mayBeChance: shiftMayBeChance(both, change, measures.length) };
}

/** What the new version takes more or less of. Every question is compared with itself. Dollars are left out unless both versions have a price. */
export const numberChanges = (before: Numbers, after: Numbers): readonly NumberChange[] =>
  measures.filter((what) => what !== 'dollars' || (before.dollars !== undefined && after.dollars !== undefined)).map((what) => changeOf(what, before, after));
