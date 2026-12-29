import { clearShift } from '../chance/index.js';
import type { Numbers } from './sumUp.js';
import { byQuestion, typicalIn, typicalOf, type Measure } from './typical.js';

/** One number in both versions. It says nothing about what is right. */
export interface NumberChange {
  readonly what: Measure;
  /** As in `Numbers`, but only for questions that both versions answered. */
  readonly before?: number;
  readonly after?: number;
  readonly change: 'more' | 'less' | 'same' | 'not known';
  /** For `more` and `less`: in how many of the questions that both answered it went this way. One run that hung can turn the averages round, but not this. */
  readonly questions?: { readonly thisWay: number; readonly of: number };
  /** For `more` and `less`: luck alone makes such a difference more than once in 20 times, shared out among all numbers that are compared. */
  readonly mayBeChance?: boolean;
}

const measures: readonly Measure[] = ['seconds', 'modelCalls', 'toolCalls', 'tokens', 'dollars'];
/** Two averages of the same numbers can differ in their last digit. */
const isSame = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-9 * Math.max(a, b);

function changeOf(what: Measure, before: Numbers, after: Numbers): NumberChange {
  const now = byQuestion(after.runs, what);
  const both = [...byQuestion(before.runs, what)].flatMap(([question, values]) => (now.has(question) ? [{ before: values, after: now.get(question)! }] : []));
  if (both.length === 0) return { what, change: 'not known' };
  const [old, late] = [typicalOf(what, both.map((one) => one.before)), typicalOf(what, both.map((one) => one.after))];
  // Clear is what the questions say, each compared with itself. Without that, only the averages can say which is higher.
  const clear = clearShift(both, measures.length);
  if (clear === undefined && isSame(old, late)) return { what, before: old, after: late, change: 'same' };
  const change = clear ?? (late > old ? 'more' : 'less');
  const thisWay = both.filter((one) => { const [a, b] = [typicalIn(what, one.before), typicalIn(what, one.after)]; return change === 'more' ? b > a : b < a; }).length;
  return { what, before: old, after: late, change, questions: { thisWay, of: both.length }, mayBeChance: clear === undefined };
}

/** What the new version takes more or less of. Every question is compared with itself, and counts the same. Dollars are left out unless both versions have a price. */
export const numberChanges = (before: Numbers, after: Numbers): readonly NumberChange[] =>
  measures.filter((what) => what !== 'dollars' || (before.dollars !== undefined && after.dollars !== undefined)).map((what) => changeOf(what, before, after));
