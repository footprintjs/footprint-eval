import { clearShift, wayOf } from '../chance/index.js';
import type { Numbers } from './sumUp.js';
import { byQuestion, typicalOf, type Measure, type OneQuestion } from './typical.js';

/** One number in both versions. It says nothing about what is right. */
export interface NumberChange {
  readonly what: Measure;
  /** As in `Numbers`, but only for questions that both versions answered. */
  readonly before?: number;
  readonly after?: number;
  readonly change: 'more' | 'less' | 'same' | 'not known';
  /** For `more` and `less`: in how many of the questions that both answered it went this way, by where their new runs lie among all their runs. One run that hung can turn the averages round, but not this. */
  readonly questions?: { readonly thisWay: number; readonly of: number };
  /** For `more` and `less`: luck alone makes such a difference more than once in 20 times, shared out among all numbers that are compared. Or it would do so if every run that came to no answer had gone against it. */
  readonly mayBeChance?: boolean;
}

const measures: readonly Measure[] = ['seconds', 'modelCalls', 'toolCalls', 'tokens', 'dollars'];
/** Two averages of the same numbers can differ in their last digit. */
const isSame = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-9 * Math.max(a, b);

interface Asked {
  readonly before: OneQuestion;
  readonly after: OneQuestion;
}

/** The same question, if every run of it that came to no answer had gone against this way. */
function against({ before, after }: Asked, way: 'more' | 'less') {
  const [least, most] = [0, Number.MAX_VALUE];
  const filled = ({ values, leftOut }: OneQuestion, value: number): readonly number[] => [...values, ...Array.from({ length: leftOut }, () => value)];
  return way === 'more' ? { before: filled(before, most), after: filled(after, least) } : { before: filled(before, least), after: filled(after, most) };
}

function changeOf(what: Measure, before: Numbers, after: Numbers): NumberChange {
  const now = byQuestion(after.runs, what);
  const asked = [...byQuestion(before.runs, what)].flatMap(([question, old]): readonly Asked[] => (now.has(question) ? [{ before: old, after: now.get(question)! }] : []));
  const both = asked.map((one) => ({ before: one.before.values, after: one.after.values })).filter((one) => one.before.length > 0 && one.after.length > 0);
  if (both.length === 0 || asked.some((one) => one.before.missing + one.after.missing > 0)) return { what, change: 'not known' };
  const [old, late] = [typicalOf(what, both.map((one) => one.before)), typicalOf(what, both.map((one) => one.after))];
  // Clear is what the questions say, each compared with itself. Without that, only the averages can say which is higher.
  const clear = clearShift(both, measures.length);
  if (clear === undefined && isSame(old, late)) return { what, before: old, after: late, change: 'same' };
  const change = clear ?? (late > old ? 'more' : 'less');
  const thisWay = both.filter((one) => wayOf(one) === change).length;
  // An agent that is stopped or breaks off in its long runs must not look quick or cheap by those that are left.
  const isSure = clear !== undefined && clearShift(asked.map((one) => against(one, clear)), measures.length) === clear;
  return { what, before: old, after: late, change, questions: { thisWay, of: both.length }, mayBeChance: !isSure };
}

/** What the new version takes more or less of. Every question is compared with itself, and counts the same. A number that is missing in a run with an answer cannot be compared. Dollars are left out unless both versions have a price. */
export const numberChanges = (before: Numbers, after: Numbers): readonly NumberChange[] =>
  measures.filter((what) => what !== 'dollars' || (before.dollars !== undefined && after.dollars !== undefined)).map((what) => changeOf(what, before, after));
