import { clearShift, wayOf } from '../chance/index.js';
import type { Numbers } from './sumUp.js';
import type { Measure, RunNumbers } from './took.js';
import { byQuestion, everyRun, typicalOf, usualOf, type OneQuestion } from './typical.js';

/** One number in both versions. It says nothing about what is right. */
export interface NumberChange {
  readonly what: Measure;
  /** As in `Numbers`, but only for questions that say something about both versions. */
  readonly before?: number;
  readonly after?: number;
  readonly change: 'more' | 'less' | 'same' | 'not known';
  /** Questions that are not in these numbers, because a version was never asked them, or never finished them and had taken no more than usual by then. Nobody knows what they would have taken. Absent when there are none. */
  readonly leftOut?: number;
  /** For `more` and `less`: in how many of all questions it went this way, by where their new runs lie among all their runs. One run that hung can turn the averages round, but not this. */
  readonly questions?: { readonly thisWay: number; readonly of: number };
  /** For `more` and `less`: luck alone makes such a difference more than once in 20 times, shared out among all numbers that are compared. Or it would do so if every run without an answer had gone against it, or all runs together had taken the opposite by then. */
  readonly mayBeChance?: boolean;
}

/** All numbers that are compared. */
export const measures: readonly Measure[] = ['seconds', 'modelCalls', 'toolCalls', 'tokens', 'dollars'];
/** Two averages of the same numbers can differ in their last digit. */
const isSame = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-9 * Math.max(a, b);

/** One question that both versions were asked. */
interface Asked {
  readonly before: OneQuestion;
  readonly after: OneQuestion;
}

const wayFrom = (before: number, after: number): 'more' | 'less' | undefined => (isSame(before, after) ? undefined : after > before ? 'more' : 'less');

/** Every run with what it had taken by then, whether it came to an answer or not. */
const soFar = ({ values, atLeast }: OneQuestion): readonly number[] => [...values, ...atLeast];

/** The same question, if every run of it that came to no answer had gone against this way: those of one version had been done, and those of the other had gone on for ever. */
function against({ before, after }: Asked, way: 'more' | 'less') {
  const forEver = ({ values, atLeast }: OneQuestion): readonly number[] => [...values, ...atLeast.map(() => Number.MAX_VALUE)];
  return way === 'more' ? { before: forEver(before), after: soFar(after) } : { before: soFar(before), after: forEver(after) };
}

/** What a question says for certain in both versions, and every run of it. A run without an answer says something only when it had taken more than a usual one by then. When a version has no answer, the other one says what is usual. When neither has, nobody knows, and the question says nothing. */
function sidesOf(what: Measure, { before, after }: Asked) {
  const [old, now] = [usualOf(what, before.values), usualOf(what, after.values)];
  const sideOf = (one: OneQuestion, usual = Infinity) => ({ told: [...one.values, ...one.atLeast.filter((soFar) => soFar > usual)], all: everyRun(one, usual) });
  const sides = { before: sideOf(before, old ?? now), after: sideOf(after, now ?? old) };
  return { told: { before: sides.before.told, after: sides.after.told }, all: { before: sides.before.all, after: sides.after.all } };
}

/** Is there a run of which nobody knows what was asked before it, while the other version was asked the same words? Then nobody knows which questions belong together. */
const cannotPair = (some: readonly RunNumbers[], others: readonly RunNumbers[]): boolean =>
  some.some(({ question, after }) => after?.includes(null) === true && others.some((one) => one.question === question));

function changeOf(what: Measure, before: Numbers, after: Numbers, among: number): NumberChange {
  const [first, now] = [byQuestion(before.runs, what), byQuestion(after.runs, what)];
  const asked = [...first].flatMap(([question, old]): readonly Asked[] => (now.has(question) ? [{ before: old, after: now.get(question)! }] : []));
  const both = asked.map((one) => ({ ...sidesOf(what, one), one })).filter(({ told }) => told.before.length > 0 && told.after.length > 0);
  if (both.length === 0 || cannotPair(before.runs, after.runs) || cannotPair(after.runs, before.runs) || asked.some((one) => one.before.missing + one.after.missing > 0)) return { what, change: 'not known' };
  const told = both.map((one) => one.told);
  const all = new Set([...first.keys(), ...now.keys()]).size;
  const leftOut = all > both.length && { leftOut: all - both.length };
  const [old, late] = [typicalOf(what, both.map(({ all }) => all.before)), typicalOf(what, both.map(({ all }) => all.after))];
  // Clear is what the questions say, each compared with itself. Without that, only the averages can say which is higher.
  const clear = clearShift(told, among);
  const change = clear ?? wayFrom(old, late);
  // Of a version that never answered, only what is clear all the same is known.
  const hasAnswers = (['before', 'after'] as const).every((side) => both.some(({ one }) => one[side].values.length > 0));
  // An agent that is stopped or breaks off in its long runs must not look quick or cheap by those that are left.
  const holds = clear !== undefined && clearShift(asked.map((one) => against(one, clear)), among) === clear;
  // Nor may the averages hide that all runs together had taken the opposite by then.
  const byThen = wayFrom(typicalOf(what, asked.map((one) => soFar(one.before))), typicalOf(what, asked.map((one) => soFar(one.after))));
  const hides = wayFrom(old, late) === clear && byThen !== clear;
  const mayBeChance = !holds || hides;
  if (!hasAnswers && mayBeChance) return { what, change: 'not known' };
  if (change === undefined) return { what, before: old, after: late, change: 'same', ...leftOut };
  return { what, before: old, after: late, change, ...leftOut, questions: { thisWay: told.filter((one) => wayOf(one) === change).length, of: all }, mayBeChance };
}

/** What the new version takes more or less of. Every question is compared with itself, and counts the same. A number that is missing in a run with an answer cannot be compared. Dollars are left out unless both versions have a price. `beside`: how many other numbers are compared at the same time. */
export const numberChanges = (before: Numbers, after: Numbers, beside = 0): readonly NumberChange[] =>
  measures.filter((what) => what !== 'dollars' || (before.dollars !== undefined && after.dollars !== undefined)).map((what) => changeOf(what, before, after, measures.length + beside));
